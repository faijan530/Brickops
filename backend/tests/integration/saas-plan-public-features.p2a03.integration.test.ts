import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";

configurePlatformTestSecrets();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

test("P2A-03: platform admin controls the ordered public feature list without changing entitlement flags", async () => {
  const session = await createPlatformAdminSession("SUPER_ADMIN");
  const code = `PUBLIC_FEATURES_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const plan = await prisma.saasPlan.create({
    data: {
      code,
      name: "Public Feature Test",
      billingCycle: "MONTHLY",
      price: 1999,
      currency: "INR",
      trialDays: 0,
      maxPlants: 1,
      maxUsers: 5,
      features: { advancedReports: true, exports: false },
      status: "ACTIVE",
      isPublic: true,
      sortOrder: 998
    }
  });

  // P2C-11 made public quota metadata authoritative. Seed the same canonical quota rows
  // that a real plan carries, but make the fixture idempotent because plan provisioning may
  // already have created them in the shared integration database.
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO public."SaasPlanQuota" (
      "id", "planId", "quotaCode", "measurementType", "limitValue", "resetPolicy",
      "enforcementEnabled", "publicVisible", "sortOrder", "createdAt", "updatedAt"
    ) VALUES
      (${randomUUID()}::uuid, ${plan.id}::uuid, 'ACTIVE_PLANTS', 'GAUGE', 1, 'NONE', true, true, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
      (${randomUUID()}::uuid, ${plan.id}::uuid, 'ACTIVE_USERS', 'GAUGE', 5, 'NONE', true, true, 20, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT ("planId", "quotaCode") DO UPDATE SET
      "measurementType"=EXCLUDED."measurementType",
      "limitValue"=EXCLUDED."limitValue",
      "resetPolicy"=EXCLUDED."resetPolicy",
      "enforcementEnabled"=EXCLUDED."enforcementEnabled",
      "publicVisible"=EXCLUDED."publicVisible",
      "sortOrder"=EXCLUDED."sortOrder",
      "updatedAt"=CURRENT_TIMESTAMP
  `);

  try {
    const update = await session.request
      .put(`/api/v1/platform-admin/plans/${plan.id}/public-features`)
      .set(auth(session.token))
      .send({
        features: ["Production and stock", "Customer/vendor accounts", "Production and stock"],
        reason: "Configure public pricing card"
      });

    assert.equal(update.status, 200, JSON.stringify(update.body));
    assert.deepEqual(update.body.data.features, ["Production and stock", "Customer/vendor accounts"]);

    const read = await session.request
      .get(`/api/v1/platform-admin/plans/${plan.id}/public-features`)
      .set(auth(session.token));
    assert.equal(read.status, 200, JSON.stringify(read.body));
    assert.deepEqual(read.body.data.features, ["Production and stock", "Customer/vendor accounts"]);

    const refreshed = await prisma.saasPlan.findUnique({ where: { id: plan.id } });
    assert.deepEqual(refreshed?.features, { advancedReports: true, exports: false }, "public copy must not overwrite entitlement flags");

    const catalogue = await session.request.get("/api/v1/subscription/plans/public");
    assert.equal(catalogue.status, 200, JSON.stringify(catalogue.body));
    const publicPlan = catalogue.body.data.find((row: { id: string }) => row.id === plan.id);
    assert.ok(publicPlan);
    assert.deepEqual(
      publicPlan.features,
      ["Production and stock", "Customer/vendor accounts", "1 Plants", "5 Users"],
      "public catalogue keeps admin marketing copy and appends canonical public quota claims"
    );
    assert.equal(publicPlan.features.includes("advancedReports"), false);
    assert.deepEqual(
      publicPlan.quotas.map((quota: { code: string; limit: number | null }) => ({ code: quota.code, limit: quota.limit })),
      [
        { code: "ACTIVE_PLANTS", limit: 1 },
        { code: "ACTIVE_USERS", limit: 5 }
      ],
      "canonical quota metadata is exposed alongside synthesized public labels"
    );
  } finally {
    await prisma.$executeRaw(Prisma.sql`DELETE FROM public."SaasPlanQuota" WHERE "planId"=${plan.id}::uuid`);
    await prisma.saasPlan.delete({ where: { id: plan.id } });
    await prisma.platformAdminAuditLog.deleteMany({ where: { platformAdminId: session.admin.id } });
    await prisma.platformAdminSession.deleteMany({ where: { platformAdminId: session.admin.id } });
    await prisma.platformAdmin.delete({ where: { id: session.admin.id } });
  }
});

test("P2A-03: enabled FREE public catalogue copy can be edited without touching entitlements", async () => {
  const session = await createPlatformAdminSession("SUPER_ADMIN");
  const free = await prisma.saasPlan.findUniqueOrThrow({ where: { code: "FREE" } });
  const beforeRows = await prisma.$queryRaw<Array<{ label: string; sortOrder: number }>>`
    SELECT "label", "sortOrder"
    FROM billing."SaasPlanPublicFeature"
    WHERE "planId" = ${free.id}::uuid
    ORDER BY "sortOrder" ASC, "createdAt" ASC
  `;

  try {
    const update = await session.request
      .put(`/api/v1/platform-admin/plans/${free.id}/public-features`)
      .set(auth(session.token))
      .send({ features: ["FREE core", "FREE onboarding"], reason: "Enable free plan feature copy" });

    assert.equal(update.status, 200, JSON.stringify(update.body));
    assert.deepEqual(update.body.data.features, ["FREE core", "FREE onboarding"]);

    const afterRows = await prisma.$queryRaw<Array<{ label: string }>>`
      SELECT "label"
      FROM billing."SaasPlanPublicFeature"
      WHERE "planId" = ${free.id}::uuid
      ORDER BY "sortOrder" ASC, "createdAt" ASC
    `;
    assert.deepEqual(
      afterRows,
      [{ label: "FREE core" }, { label: "FREE onboarding" }],
      "FREE public catalogue copy must match the requested ordered values even when the prior shared state was identical"
    );

    const refreshed = await prisma.saasPlan.findUniqueOrThrow({ where: { id: free.id } });
    assert.deepEqual(refreshed.features, free.features, "public feature edits must not overwrite plan entitlements");

    const adminPlans = await session.request.get("/api/v1/platform-admin/plans").set(auth(session.token));
    assert.equal(adminPlans.status, 200, JSON.stringify(adminPlans.body));
    const freeRow = adminPlans.body.data.find((row: { id: string }) => row.id === free.id);
    assert.ok(freeRow);
    assert.equal(freeRow.editable, true);
  } finally {
    // Restore the shared FREE plan marketing rows exactly so later catalogue tests do not inherit
    // this test's copy changes when the complete integration suite uses one database.
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPlanPublicFeature" WHERE "planId"=${free.id}::uuid`);
    for (const row of beforeRows) {
      await prisma.$executeRaw(Prisma.sql`
        INSERT INTO billing."SaasPlanPublicFeature" ("id", "planId", "label", "sortOrder", "createdAt", "updatedAt")
        VALUES (${randomUUID()}::uuid, ${free.id}::uuid, ${row.label}, ${row.sortOrder}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `);
    }
    await prisma.platformAdminAuditLog.deleteMany({ where: { platformAdminId: session.admin.id } });
    await prisma.platformAdminSession.deleteMany({ where: { platformAdminId: session.admin.id } });
    await prisma.platformAdmin.delete({ where: { id: session.admin.id } });
  }
});