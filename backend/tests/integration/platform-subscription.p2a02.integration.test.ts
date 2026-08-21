import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, createSaasPlanViaApi, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";
import { randomMobile, registerTenant, TEST_TRIAL_PLAN_CODE } from "../helpers/vendor-test.utils";

configurePlatformTestSecrets();

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const eventKey = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;

test("P2A-02/P2A-03: tenant registration creates the selected paid plan trial and lifecycle event", async () => {
  const ctx = await registerTenant();
  const subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: ctx.tenantId }, include: { plan: true } });
  assert.equal(subscription.plan.code, TEST_TRIAL_PLAN_CODE);
  assert.equal(subscription.status, "TRIAL");
  assert.ok(subscription.trialStartedAt);
  assert.ok(subscription.trialEndsAt);
  assert.equal(subscription.currentPeriodStart, null);
  assert.equal(subscription.currentPeriodEnd, null);
  const events = await prisma.subscriptionEvent.findMany({ where: { tenantId: ctx.tenantId } });
  assert.ok(events.some((event) => event.eventType === "TRIAL_STARTED"));
  assert.equal(events.some((event) => event.eventType === "FREE_SUBSCRIPTION_STARTED"), false);
});

test("P2A-02: tenant and platform authentication boundaries are non-interchangeable and Support Admin is read-only", async () => {
  const tenant = await registerTenant();
  const superAdmin = await createPlatformAdminSession("SUPER_ADMIN");
  const support = await createPlatformAdminSession("SUPPORT_ADMIN");

  const tenantToPlatform = await tenant.request.get("/api/v1/platform-admin/dashboard").set(auth(tenant.token));
  assert.equal(tenantToPlatform.status, 401);
  assert.equal(tenantToPlatform.body.error.code, "PLATFORM_AUTH_UNAUTHORIZED");

  const platformToTenant = await superAdmin.request.get("/api/v1/subscription/me").set(auth(superAdmin.token));
  assert.equal(platformToTenant.status, 401);
  assert.equal(platformToTenant.body.error.code, "AUTH_UNAUTHORIZED");

  const dashboard = await superAdmin.request.get("/api/v1/platform-admin/dashboard").set(auth(superAdmin.token));
  assert.equal(dashboard.status, 200);

  const supportRead = await support.request.get("/api/v1/platform-admin/plans").set(auth(support.token));
  assert.equal(supportRead.status, 200);
  const supportWrite = await support.request.post("/api/v1/platform-admin/plans").set(auth(support.token)).send({});
  assert.equal(supportWrite.status, 403);
  assert.equal(supportWrite.body.error.code, "PLATFORM_ADMIN_FORBIDDEN");
});

test("P2A-02: activation/payment/reversal/suspension/reactivation are explicit, idempotent and auditable", async () => {
  const tenant = await registerTenant();
  const admin = await createPlatformAdminSession();
  const plan = await createSaasPlanViaApi(admin.token);

  // Put the paid-plan trial fixture into a non-active state so this test exercises
  // the exceptional platform-admin activation lifecycle itself.
  await prisma.tenantSubscription.update({
    where: { tenantId: tenant.tenantId },
    data: {
      status: "EXPIRED",
      currentPeriodEnd: null,
      graceEndsAt: null,
      cancelAtPeriodEnd: false
    }
  });

  const activateKey = eventKey("activate");
  const activateBody = { planId: plan.id, reason: "Customer manually activated by platform admin", idempotencyKey: activateKey };

  const activated = await admin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/activate`).set(auth(admin.token)).send(activateBody);
  assert.equal(activated.status, 200, JSON.stringify(activated.body));
  assert.equal(activated.body.data.status, "ACTIVE");

  const replay = await admin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/activate`).set(auth(admin.token)).send(activateBody);
  assert.equal(replay.status, 200, JSON.stringify(replay.body));
  const activationEvents = await prisma.subscriptionEvent.count({ where: { tenantId: tenant.tenantId, eventType: "SUBSCRIPTION_ACTIVATED", idempotencyKey: activateKey } });
  assert.equal(activationEvents, 1);

  const invalidSecondActivation = await admin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/activate`).set(auth(admin.token)).send({ ...activateBody, idempotencyKey: eventKey("activate-again") });
  assert.equal(invalidSecondActivation.status, 409);
  assert.equal(invalidSecondActivation.body.error.code, "SUBSCRIPTION_ALREADY_ACTIVE");

  const paymentKey = eventKey("payment");
  const paymentBody = { amount: 1499, currency: "INR", paymentMethod: "UPI", paymentDate: new Date().toISOString(), provider: "manual-test", providerReference: `upi-${paymentKey}`, status: "CONFIRMED", notes: "Test confirmed payment", idempotencyKey: paymentKey };
  const payment = await admin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/payments`).set(auth(admin.token)).send(paymentBody);
  assert.equal(payment.status, 201, JSON.stringify(payment.body));
  const paymentReplay = await admin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/payments`).set(auth(admin.token)).send(paymentBody);
  assert.equal(paymentReplay.status, 201, JSON.stringify(paymentReplay.body));
  assert.equal(paymentReplay.body.data.id, payment.body.data.id);
  assert.equal(await prisma.subscriptionPayment.count({ where: { tenantId: tenant.tenantId, idempotencyKey: paymentKey } }), 1);

  const reversed = await admin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/payments/${payment.body.data.id}/reverse`).set(auth(admin.token)).send({ reason: "Bank settlement reversed", idempotencyKey: eventKey("reverse") });
  assert.equal(reversed.status, 200, JSON.stringify(reversed.body));
  assert.equal(reversed.body.data.status, "REVERSED");
  const reverseAgain = await admin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/payments/${payment.body.data.id}/reverse`).set(auth(admin.token)).send({ reason: "Duplicate reversal attempt", idempotencyKey: eventKey("reverse-again") });
  assert.equal(reverseAgain.status, 409);
  assert.equal(reverseAgain.body.error.code, "SUBSCRIPTION_PAYMENT_ALREADY_REVERSED");

  const suspended = await admin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/suspend`).set(auth(admin.token)).send({ reason: "Administrative billing hold", idempotencyKey: eventKey("suspend") });
  assert.equal(suspended.status, 200);
  assert.equal(suspended.body.data.status, "SUSPENDED");

  const blockedMutation = await tenant.request.post("/api/v1/vendors").set(auth(tenant.token)).send({ name: `Blocked Vendor ${Date.now()}`, address: "Singrauli Main Road", district: "Singrauli", state: "Madhya Pradesh" });
  assert.equal(blockedMutation.status, 403);
  assert.equal(blockedMutation.body.error.code, "SUBSCRIPTION_SUSPENDED");

  const blockedRead = await tenant.request.get("/api/v1/vendors").set(auth(tenant.token));
  assert.equal(blockedRead.status, 403);
  assert.equal(blockedRead.body.error.code, "SUBSCRIPTION_SUSPENDED");

  const retainedRead = await tenant.request.get("/api/v1/subscription/me").set(auth(tenant.token));
  assert.equal(retainedRead.status, 200);
  assert.equal(retainedRead.body.data.effectiveStatus, "SUSPENDED");

  const reactivated = await admin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/reactivate`).set(auth(admin.token)).send({ reason: "Billing hold cleared", idempotencyKey: eventKey("reactivate") });
  assert.equal(reactivated.status, 200);
  assert.equal(reactivated.body.data.status, "ACTIVE");

  const auditCount = await prisma.platformAdminAuditLog.count({ where: { tenantId: tenant.tenantId } });
  assert.ok(auditCount >= 5);
});

test("P2A-02: paid-plan trial expiry blocks normal reads and writes while subscription recovery remains available", async () => {
  const tenant = await registerTenant();
  await prisma.tenantSubscription.update({
    where: { tenantId: tenant.tenantId },
    data: {
      status: "TRIAL",
      trialStartedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      trialEndsAt: new Date(Date.now() - 60_000),
      currentPeriodStart: null,
      currentPeriodEnd: null,
      graceEndsAt: null,
      cancelAtPeriodEnd: false
    }
  });

  const me = await tenant.request.get("/api/v1/subscription/me").set(auth(tenant.token));
  assert.equal(me.status, 200);
  assert.equal(me.body.data.status, "TRIAL");
  assert.equal(me.body.data.effectiveStatus, "EXPIRED");

  const blockedWrite = await tenant.request.post("/api/v1/vendors").set(auth(tenant.token)).send({ name: `Expired Vendor ${Date.now()}`, address: "Singrauli Main Road", district: "Singrauli", state: "Madhya Pradesh" });
  assert.equal(blockedWrite.status, 403);
  assert.equal(blockedWrite.body.error.code, "SUBSCRIPTION_TRIAL_EXPIRED");

  const blockedRead = await tenant.request.get("/api/v1/vendors").set(auth(tenant.token));
  assert.equal(blockedRead.status, 403);
  assert.equal(blockedRead.body.error.code, "SUBSCRIPTION_TRIAL_EXPIRED");
});

test("P2A-02: server-side feature gates protect reports, exports and offline sync", async () => {
  const tenant = await registerTenant();
  const admin = await createPlatformAdminSession();
  const restricted = await createSaasPlanViaApi(admin.token, { features: { advancedReports: false, exports: false, offlinePwa: false, notifications: false, transport: false } });
  await prisma.tenantSubscription.update({
    where: { tenantId: tenant.tenantId },
    data: {
      planId: restricted.id,
      status: "ACTIVE",
      trialStartedAt: null,
      trialEndsAt: null,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      graceEndsAt: null,
      cancelAtPeriodEnd: false
    }
  });

  const reports = await tenant.request.get("/api/v1/reports/financial").set(auth(tenant.token));
  assert.equal(reports.status, 403);
  assert.equal(reports.body.error.code, "PLAN_FEATURE_NOT_AVAILABLE");

  const exports = await tenant.request.get("/api/v1/reports/export/pdf?reportType=financial").set(auth(tenant.token));
  assert.equal(exports.status, 403);
  assert.equal(exports.body.error.code, "PLAN_FEATURE_NOT_AVAILABLE");

  const offline = await tenant.request.get("/api/v1/dashboard-sync").set(auth(tenant.token));
  assert.equal(offline.status, 403);
  assert.equal(offline.body.error.code, "PLAN_FEATURE_NOT_AVAILABLE");
});

test("P2A-02: concurrent plant and staff creation cannot exceed plan limits", async () => {
  const tenant = await registerTenant();
  const plan = await prisma.saasPlan.create({
    data: {
      code: `LIMIT_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
      name: "Concurrency Limit Test",
      billingCycle: "MONTHLY",
      price: 999,
      currency: "INR",
      maxPlants: 1,
      maxUsers: 2,
      trialDays: 0,
      features: { advancedReports: true, exports: true, offlinePwa: true, notifications: true, transport: true },
      status: "ACTIVE"
    }
  });
  await prisma.tenantSubscription.update({
    where: { tenantId: tenant.tenantId },
    data: { planId: plan.id, status: "ACTIVE", trialStartedAt: null, trialEndsAt: null, currentPeriodStart: new Date(), currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }
  });

  const plantRequests = ["Quota Plant A", "Quota Plant B"].map((name) => tenant.request.post("/api/v1/plants").set(auth(tenant.token)).send({ name: `${name} ${Date.now()} ${Math.random()}`, address: "Industrial Area Singrauli", state: "Madhya Pradesh", district: "Singrauli" }));
  const plantResults = await Promise.all(plantRequests);
  assert.deepEqual(plantResults.map((r) => r.status).sort(), [201, 403]);
  const rejectedPlant = plantResults.find((r) => r.status === 403)!;
  assert.equal(rejectedPlant.body.error.code, "PLAN_PLANT_LIMIT_REACHED");
  assert.equal(await prisma.plant.count({ where: { tenantId: tenant.tenantId, status: "ACTIVE", deletedAt: null } }), 1);
  const winningPlant = plantResults.find((r) => r.status === 201)!.body.data;

  const manager = await prisma.role.findFirstOrThrow({ where: { tenantId: tenant.tenantId, name: "Manager" } });
  const staffResults = await Promise.all([0, 1].map((index) => tenant.request.post("/api/v1/staff").set(auth(tenant.token)).send({
    fullName: `Quota Manager ${index}`,
    mobile: randomMobile(),
    email: `quota_${Date.now()}_${index}_${Math.random()}@example.com`,
    roleId: manager.id,
    plantIds: [winningPlant.id],
    password: "Password@123",
    status: "ACTIVE",
    createCashier: false,
    openingBalance: 0
  })));
  assert.deepEqual(staffResults.map((r) => r.status).sort(), [201, 403]);
  const rejectedStaff = staffResults.find((r) => r.status === 403)!;
  assert.equal(rejectedStaff.body.error.code, "PLAN_USER_LIMIT_REACHED");
  assert.equal(await prisma.user.count({ where: { tenantId: tenant.tenantId, status: "ACTIVE", deletedAt: null } }), 2);
});
