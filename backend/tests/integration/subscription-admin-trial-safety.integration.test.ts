import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";
import { registerTenant } from "../helpers/vendor-test.utils";

configurePlatformTestSecrets();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const key = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;

test("subscription admin: an effectively expired trial cannot be suspended as if it were still live", async () => {
  const tenant = await registerTenant();
  const admin = await createPlatformAdminSession();
  const now = Date.now();

  await prisma.tenantSubscription.update({
    where: { tenantId: tenant.tenantId },
    data: {
      status: "TRIAL",
      trialStartedAt: new Date(now - 3 * 24 * 60 * 60 * 1000),
      trialEndsAt: new Date(now - 60_000),
      currentPeriodStart: null,
      currentPeriodEnd: null,
      graceEndsAt: null,
      suspendedAt: null,
      suspensionReason: null
    }
  });

  const response = await admin.request
    .post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/suspend`)
    .set(auth(admin.token))
    .send({ reason: "Expired trial must not enter suspended state", idempotencyKey: key("expired-trial-suspend") });

  assert.equal(response.status, 409, JSON.stringify(response.body));
  assert.equal(response.body.error.code, "SUBSCRIPTION_TRANSITION_INVALID");

  const stored = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: tenant.tenantId } });
  assert.equal(stored.status, "TRIAL");

  const me = await tenant.request.get("/api/v1/subscription/me").set(auth(tenant.token));
  assert.equal(me.status, 200, JSON.stringify(me.body));
  assert.equal(me.body.data.effectiveStatus, "EXPIRED");
});

test("subscription admin: an expired trial cannot be revived to ACTIVE through reactivate", async () => {
  const tenant = await registerTenant();
  const admin = await createPlatformAdminSession();
  const now = Date.now();

  await prisma.tenantSubscription.update({
    where: { tenantId: tenant.tenantId },
    data: {
      status: "SUSPENDED",
      trialStartedAt: new Date(now - 3 * 24 * 60 * 60 * 1000),
      trialEndsAt: new Date(now - 60_000),
      currentPeriodStart: null,
      currentPeriodEnd: null,
      graceEndsAt: null,
      suspendedAt: new Date(now - 30_000),
      suspensionReason: "Safety fixture"
    }
  });

  const response = await admin.request
    .post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/reactivate`)
    .set(auth(admin.token))
    .send({ reason: "Expired trial must not be reactivated", idempotencyKey: key("expired-trial-reactivate") });

  assert.equal(response.status, 409, JSON.stringify(response.body));
  assert.equal(response.body.error.code, "TRIAL_REACTIVATION_EXPIRED");

  const stored = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: tenant.tenantId } });
  assert.equal(stored.status, "SUSPENDED");
  assert.ok(stored.trialEndsAt && stored.trialEndsAt.getTime() < Date.now());
});

test("subscription admin: a paid subscription past its scheduled cancellation boundary cannot be reactivated into grace", async () => {
  const tenant = await registerTenant();
  const admin = await createPlatformAdminSession();
  const now = Date.now();

  await prisma.tenantSubscription.update({
    where: { tenantId: tenant.tenantId },
    data: {
      status: "SUSPENDED",
      trialStartedAt: null,
      trialEndsAt: null,
      currentPeriodStart: new Date(now - 31 * 24 * 60 * 60 * 1000),
      currentPeriodEnd: new Date(now - 60_000),
      graceEndsAt: new Date(now + 3 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: true,
      suspendedAt: new Date(now - 30_000),
      suspensionReason: "Cancellation boundary safety fixture"
    }
  });

  const response = await admin.request
    .post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/reactivate`)
    .set(auth(admin.token))
    .send({ reason: "Cancelled period must remain ended", idempotencyKey: key("cancelled-period-reactivate") });

  assert.equal(response.status, 409, JSON.stringify(response.body));
  assert.equal(response.body.error.code, "SUBSCRIPTION_REACTIVATION_CANCELLED");

  const stored = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: tenant.tenantId } });
  assert.equal(stored.status, "SUSPENDED");
  assert.equal(stored.cancelAtPeriodEnd, true);
});

test("subscription admin: protected LEGACY migration plan cannot be assigned to a tenant", async () => {
  const tenant = await registerTenant();
  const admin = await createPlatformAdminSession();
  const legacy = await prisma.saasPlan.findUniqueOrThrow({ where: { code: "LEGACY" } });
  const before = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: tenant.tenantId } });

  await prisma.tenantSubscription.update({
    where: { tenantId: tenant.tenantId },
    data: { status: "EXPIRED", trialEndsAt: new Date(Date.now() - 60_000) }
  });

  const response = await admin.request
    .post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/activate`)
    .set(auth(admin.token))
    .send({ planId: legacy.id, reason: "Protected plan assignment negative test", idempotencyKey: key("legacy-assign") });

  assert.equal(response.status, 409, JSON.stringify(response.body));
  assert.equal(response.body.error.code, "LEGACY_PLAN_PROTECTED");

  const after = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: tenant.tenantId } });
  assert.equal(after.planId, before.planId, "rejected LEGACY assignment must not change the tenant plan");
});
