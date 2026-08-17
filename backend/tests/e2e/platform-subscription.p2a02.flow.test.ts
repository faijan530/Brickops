import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, createSaasPlanViaApi, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";
import { registerTenant } from "../helpers/vendor-test.utils";

configurePlatformTestSecrets();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const key = (name: string) => `${name}-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;

test("P2A-02 E2E: legacy trial converts to paid, suspension blocks writes, retained reads survive, and reactivation restores writes", async () => {
  const tenant = await registerTenant();
  const admin = await createPlatformAdminSession();
  const plan = await createSaasPlanViaApi(admin.token, { name: "P2A-02 E2E Paid Plan", price: 2499 });

  // New registrations are FREE/ACTIVE under P2A-03. This fixture explicitly enters a
  // legacy trial state so P2A-02 backwards-compatible conversion semantics remain tested.
  await prisma.tenantSubscription.update({
    where: { tenantId: tenant.tenantId },
    data: {
      status: "TRIAL",
      trialStartedAt: new Date(),
      trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      currentPeriodStart: null,
      currentPeriodEnd: null,
      graceEndsAt: null,
      cancelAtPeriodEnd: false
    }
  });

  const trial = await tenant.request.get("/api/v1/subscription/me").set(auth(tenant.token));
  assert.equal(trial.status, 200);
  assert.equal(trial.body.data.effectiveStatus, "TRIAL");

  const activate = await admin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/activate`).set(auth(admin.token)).send({ planId: plan.id, reason: "E2E legacy trial conversion", idempotencyKey: key("activate") });
  assert.equal(activate.status, 200, JSON.stringify(activate.body));
  assert.equal(activate.body.data.status, "ACTIVE");

  const activeMutation = await tenant.request.post("/api/v1/plants").set(auth(tenant.token)).send({ name: `E2E Plant ${Date.now()}`, address: "Industrial Area Singrauli", state: "Madhya Pradesh", district: "Singrauli" });
  assert.equal(activeMutation.status, 201, JSON.stringify(activeMutation.body));

  const suspend = await admin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/suspend`).set(auth(admin.token)).send({ reason: "E2E overdue simulation", idempotencyKey: key("suspend") });
  assert.equal(suspend.status, 200);

  const blockedMutation = await tenant.request.post("/api/v1/materials").set(auth(tenant.token)).send({ name: `Blocked Material ${Date.now()}` });
  assert.equal(blockedMutation.status, 403);
  assert.equal(blockedMutation.body.error.code, "SUBSCRIPTION_SUSPENDED");

  const retainedPlantRead = await tenant.request.get("/api/v1/plants").set(auth(tenant.token));
  assert.equal(retainedPlantRead.status, 200);
  const retainedSubscription = await tenant.request.get("/api/v1/subscription/me").set(auth(tenant.token));
  assert.equal(retainedSubscription.status, 200);
  assert.equal(retainedSubscription.body.data.effectiveStatus, "SUSPENDED");

  const reactivate = await admin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/reactivate`).set(auth(admin.token)).send({ reason: "E2E payment resolved", idempotencyKey: key("reactivate") });
  assert.equal(reactivate.status, 200);
  assert.equal(reactivate.body.data.status, "ACTIVE");

  const restoredMutation = await tenant.request.post("/api/v1/vendors").set(auth(tenant.token)).send({ name: `Restored Vendor ${Date.now()}`, address: "Singrauli Main Road", district: "Singrauli", state: "Madhya Pradesh" });
  assert.equal(restoredMutation.status, 201, JSON.stringify(restoredMutation.body));
});
