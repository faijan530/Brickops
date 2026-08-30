import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../src/core/prisma/client";
import { SaasPlanPublicFeatureService } from "../../src/modules/saas-plan/service/saas-plan-public-feature.service";

async function createPlan(maxPlants: number | null, maxUsers: number | null) {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1_000_000)}`;
  return prisma.saasPlan.create({
    data: {
      code: `P2C11_COMPAT_${suffix}`,
      name: `P2C-11 Compatibility ${suffix}`,
      billingCycle: "MONTHLY",
      price: 1,
      currency: "INR",
      trialDays: 0,
      maxPlants,
      maxUsers,
      features: {},
      isPublic: false,
      sortOrder: 99999
    }
  });
}

async function gaugeLimits(planId: string) {
  const rows = await prisma.$queryRaw<Array<{ quotaCode: string; limitValue: number | null }>>(Prisma.sql`
    SELECT "quotaCode", "limitValue"
    FROM public."SaasPlanQuota"
    WHERE "planId"=${planId}::uuid AND "quotaCode" IN ('ACTIVE_PLANTS','ACTIVE_USERS')
    ORDER BY "quotaCode"
  `);
  return new Map(rows.map((row) => [row.quotaCode, row.limitValue]));
}

async function cleanup(planId: string) {
  await prisma.$executeRaw(Prisma.sql`DELETE FROM public."SaasPlanQuota" WHERE "planId"=${planId}::uuid`);
  await prisma.saasPlan.deleteMany({ where: { id: planId } });
}

test("P2C-11 compatibility: legacy maxPlants/maxUsers and canonical gauge quotas stay synchronized both ways", async () => {
  const plan = await createPlan(2, 5);
  try {
    let limits = await gaugeLimits(plan.id);
    assert.equal(limits.get("ACTIVE_PLANTS"), 2, "new plans seed canonical ACTIVE_PLANTS");
    assert.equal(limits.get("ACTIVE_USERS"), 5, "new plans seed canonical ACTIVE_USERS");

    await prisma.saasPlan.update({ where: { id: plan.id }, data: { maxPlants: 4, maxUsers: 9 } });
    limits = await gaugeLimits(plan.id);
    assert.equal(limits.get("ACTIVE_PLANTS"), 4, "legacy plan editor plant changes update canonical quota");
    assert.equal(limits.get("ACTIVE_USERS"), 9, "legacy plan editor user changes update canonical quota");

    await prisma.$executeRaw(Prisma.sql`
      UPDATE public."SaasPlanQuota" SET "limitValue"=7, "updatedAt"=CURRENT_TIMESTAMP
      WHERE "planId"=${plan.id}::uuid AND "quotaCode"='ACTIVE_USERS'
    `);
    await prisma.$executeRaw(Prisma.sql`
      UPDATE public."SaasPlanQuota" SET "limitValue"=NULL, "updatedAt"=CURRENT_TIMESTAMP
      WHERE "planId"=${plan.id}::uuid AND "quotaCode"='ACTIVE_PLANTS'
    `);

    const synced = await prisma.saasPlan.findUniqueOrThrow({ where: { id: plan.id } });
    assert.equal(synced.maxUsers, 7, "canonical ACTIVE_USERS changes remain visible to legacy plan admin");
    assert.equal(synced.maxPlants, null, "canonical unlimited ACTIVE_PLANTS maps back to legacy null");
  } finally {
    await cleanup(plan.id);
  }
});

test("P2C-11 compatibility: legacy public feature editor cannot redefine canonical Sales/Production quotas", async () => {
  const plan = await createPlan(null, null);
  try {
    const service = new SaasPlanPublicFeatureService();
    await assert.rejects(
      () => service.replace(plan.id, ["Advanced Reports", "200 Sales Entries/month"], { actorId: randomUUID() }),
      (error: any) => error?.code === "SAAS_PLAN_PUBLIC_QUOTA_CLAIM_MANAGED"
    );

    const rows = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS count FROM billing."SaasPlanPublicFeature" WHERE "planId"=${plan.id}::uuid
    `);
    assert.equal(Number(rows[0]?.count ?? 0n), 0, "rejected legacy quota claim does not partially mutate public features");
  } finally {
    await cleanup(plan.id);
  }
});
