import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, createSaasPlanViaApi, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";
import { registerTenant } from "../helpers/vendor-test.utils";

configurePlatformTestSecrets();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

test("P2A-02 plans: Super Admin edits entitlements and changes commercial pricing through immutable price versions", async () => {
  const admin = await createPlatformAdminSession();
  const plan = await createSaasPlanViaApi(admin.token, { isPublic: true, price: 1299, maxPlants: 2, maxUsers: 8 });

  const updated = await admin.request
    .patch(`/api/v1/platform-admin/plans/${plan.id}`)
    .set(auth(admin.token))
    .send({
      maxPlants: 3,
      maxUsers: 10,
      features: { advancedReports: true, exports: true, offlinePwa: false, notifications: true, transport: false },
      reason: "Plan entitlement revision test"
    });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  assert.equal(updated.body.data.maxPlants, 3);
  assert.equal(updated.body.data.features.offlinePwa, false);

  const repriced = await admin.request
    .post(`/api/v1/platform-admin/plans/${plan.id}/prices`)
    .set(auth(admin.token))
    .send({ billingCycle: "MONTHLY", amount: 1499, currency: "INR", reason: "Commercial price revision test" });
  assert.equal(repriced.status, 201, JSON.stringify(repriced.body));
  assert.equal(repriced.body.data.amount, 1499);
  assert.equal(repriced.body.data.billingCycle, "MONTHLY");

  const adminPlans = await admin.request.get("/api/v1/platform-admin/plans").set(auth(admin.token));
  assert.equal(adminPlans.status, 200, JSON.stringify(adminPlans.body));
  const adminPlan = adminPlans.body.data.find((row: { id: string }) => row.id === plan.id);
  assert.ok(adminPlan);
  assert.equal(adminPlan.priceVersionCount, 2);
  const active = adminPlan.prices.find((row: { billingCycle: string; validTo: string | null }) => row.billingCycle === "MONTHLY" && row.validTo === null);
  const historical = adminPlan.prices.find((row: { amount: number; validTo: string | null }) => row.amount === 1299 && row.validTo !== null);
  assert.equal(active.amount, 1499);
  assert.ok(historical, "previous price must remain immutable history");

  const publicBefore = await admin.request.get("/api/v1/subscription/plans/public");
  assert.equal(publicBefore.status, 200);
  const publicRow = publicBefore.body.data.find((row: { id: string }) => row.id === plan.id);
  assert.ok(publicRow);
  assert.equal(publicRow.prices.some((row: { amount: number; billingCycle: string }) => row.amount === 1499 && row.billingCycle === "MONTHLY"), true);

  const deactivated = await admin.request
    .post(`/api/v1/platform-admin/plans/${plan.id}/deactivate`)
    .set(auth(admin.token))
    .send({ reason: "Public catalogue visibility test" });
  assert.equal(deactivated.status, 200);
  assert.equal(deactivated.body.data.status, "INACTIVE");

  const publicAfter = await admin.request.get("/api/v1/subscription/plans/public");
  assert.equal(publicAfter.status, 200);
  assert.equal(publicAfter.body.data.some((row: { id: string }) => row.id === plan.id), false);
});

test("P2A-02 plans: unused disabled plan can be hard-deleted with its local price versions", async () => {
  const admin = await createPlatformAdminSession();
  const plan = await createSaasPlanViaApi(admin.token, { isPublic: false, price: 1899 });

  const disabled = await admin.request
    .post(`/api/v1/platform-admin/plans/${plan.id}/deactivate`)
    .set(auth(admin.token))
    .send({ reason: "Prepare unused plan deletion test" });
  assert.equal(disabled.status, 200, JSON.stringify(disabled.body));
  assert.equal(disabled.body.data.deletable, true);

  const removed = await admin.request
    .delete(`/api/v1/platform-admin/plans/${plan.id}`)
    .set(auth(admin.token))
    .send({ reason: "Unused test plan cleanup" });
  assert.equal(removed.status, 200, JSON.stringify(removed.body));
  assert.equal(removed.body.data.deleted, true);
  assert.equal(await prisma.saasPlan.findUnique({ where: { id: plan.id } }), null);
  const priceRows = await prisma.$queryRaw<Array<{ count: number }>>`SELECT COUNT(*)::int AS "count" FROM billing."SaasPriceVersion" WHERE "planId" = ${plan.id}::uuid`;
  assert.equal(priceRows[0]?.count, 0);
});

test("P2A-02 plans: plan with tenant subscription history can be disabled but cannot be deleted", async () => {
  const admin = await createPlatformAdminSession();
  const tenant = await registerTenant();
  const plan = await createSaasPlanViaApi(admin.token, { isPublic: false, price: 2199 });
  await prisma.tenantSubscription.update({ where: { tenantId: tenant.tenantId }, data: { planId: plan.id } });

  const disabled = await admin.request
    .post(`/api/v1/platform-admin/plans/${plan.id}/deactivate`)
    .set(auth(admin.token))
    .send({ reason: "Retire used plan test" });
  assert.equal(disabled.status, 200, JSON.stringify(disabled.body));
  assert.equal(disabled.body.data.subscriptionCount, 1);
  assert.equal(disabled.body.data.deletable, false);

  const removed = await admin.request
    .delete(`/api/v1/platform-admin/plans/${plan.id}`)
    .set(auth(admin.token))
    .send({ reason: "Negative deletion safety test" });
  assert.equal(removed.status, 409, JSON.stringify(removed.body));
  assert.equal(removed.body.error.code, "SAAS_PLAN_IN_USE");
});

test("P2A-02 plans: LEGACY migration plan cannot be deactivated", async () => {
  const admin = await createPlatformAdminSession();
  const legacy = await prisma.saasPlan.findUniqueOrThrow({ where: { code: "LEGACY" } });
  const response = await admin.request
    .post(`/api/v1/platform-admin/plans/${legacy.id}/deactivate`)
    .set(auth(admin.token))
    .send({ reason: "Protection negative test" });
  assert.equal(response.status, 409);
  assert.equal(response.body.error.code, "LEGACY_PLAN_PROTECTED");
});

test("P2A-02 platform tenant filter uses effective EXPIRED state for an elapsed stored TRIAL", async () => {
  const tenant = await registerTenant();
  const admin = await createPlatformAdminSession();
  await prisma.tenantSubscription.update({
    where: { tenantId: tenant.tenantId },
    data: { status: "TRIAL", trialEndsAt: new Date(Date.now() - 60_000) }
  });

  const expired = await admin.request
    .get("/api/v1/platform-admin/tenants?subscriptionStatus=EXPIRED&pageSize=200")
    .set(auth(admin.token));
  assert.equal(expired.status, 200, JSON.stringify(expired.body));
  const row = expired.body.data.rows.find((item: { id: string }) => item.id === tenant.tenantId);
  assert.ok(row, "effective EXPIRED tenant must be included in EXPIRED filter");
  assert.equal(row.subscription.status, "TRIAL");
  assert.equal(row.subscription.effectiveStatus, "EXPIRED");

  const trial = await admin.request
    .get("/api/v1/platform-admin/tenants?subscriptionStatus=TRIAL&pageSize=200")
    .set(auth(admin.token));
  assert.equal(trial.status, 200);
  assert.equal(trial.body.data.rows.some((item: { id: string }) => item.id === tenant.tenantId), false);
});
