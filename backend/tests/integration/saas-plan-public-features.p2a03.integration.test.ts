import test from "node:test";
import assert from "node:assert/strict";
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
    assert.deepEqual(publicPlan.features, ["Production and stock", "Customer/vendor accounts"]);
    assert.equal(publicPlan.features.includes("advancedReports"), false);
  } finally {
    await prisma.saasPlan.delete({ where: { id: plan.id } });
    await prisma.platformAdminAuditLog.deleteMany({ where: { platformAdminId: session.admin.id } });
    await prisma.platformAdminSession.deleteMany({ where: { platformAdminId: session.admin.id } });
    await prisma.platformAdmin.delete({ where: { id: session.admin.id } });
  }
});

test("P2A-03: retired FREE public catalogue copy is read-only", async () => {
  const session = await createPlatformAdminSession("SUPER_ADMIN");
  const free = await prisma.saasPlan.findUniqueOrThrow({ where: { code: "FREE" } });
  const beforeRows = await prisma.$queryRaw<Array<{ label: string }>>`
    SELECT "label"
    FROM billing."SaasPlanPublicFeature"
    WHERE "planId" = ${free.id}::uuid
    ORDER BY "sortOrder" ASC, "createdAt" ASC
  `;

  try {
    const update = await session.request
      .put(`/api/v1/platform-admin/plans/${free.id}/public-features`)
      .set(auth(session.token))
      .send({ features: ["FREE must remain historical"], reason: "Negative retired FREE protection test" });

    assert.equal(update.status, 409, JSON.stringify(update.body));
    assert.equal(update.body.error.code, "FREE_PLAN_RETIRED");

    const afterRows = await prisma.$queryRaw<Array<{ label: string }>>`
      SELECT "label"
      FROM billing."SaasPlanPublicFeature"
      WHERE "planId" = ${free.id}::uuid
      ORDER BY "sortOrder" ASC, "createdAt" ASC
    `;
    assert.deepEqual(afterRows, beforeRows, "rejected historical FREE edit must not mutate public catalogue copy");
  } finally {
    await prisma.platformAdminAuditLog.deleteMany({ where: { platformAdminId: session.admin.id } });
    await prisma.platformAdminSession.deleteMany({ where: { platformAdminId: session.admin.id } });
    await prisma.platformAdmin.delete({ where: { id: session.admin.id } });
  }
});
