import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, createSaasPlanViaApi, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";
import { registerTenant } from "../helpers/vendor-test.utils";

configurePlatformTestSecrets();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

test("P2A-02 plans: Super Admin can edit an existing plan and public catalogue exposes only active public plans", async () => {
  const admin = await createPlatformAdminSession();
  const plan = await createSaasPlanViaApi(admin.token, { isPublic: true, price: 1299, maxPlants: 2, maxUsers: 8 });

  const updated = await admin.request
    .patch(`/api/v1/platform-admin/plans/${plan.id}`)
    .set(auth(admin.token))
    .send({
      price: 1499,
      maxPlants: 3,
      maxUsers: 10,
      features: { advancedReports: true, exports: true, offlinePwa: false, notifications: true, transport: false },
      reason: "Commercial plan revision test"
    });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  assert.equal(updated.body.data.price, 1499);
  assert.equal(updated.body.data.maxPlants, 3);
  assert.equal(updated.body.data.features.offlinePwa, false);

  const publicBefore = await admin.request.get("/api/v1/subscription/plans/public");
  assert.equal(publicBefore.status, 200);
  assert.ok(publicBefore.body.data.some((row: { id: string }) => row.id === plan.id));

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
