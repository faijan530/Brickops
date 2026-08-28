import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";
import { randomGstin, randomMobile, registerTenant, testRegistrationPlan } from "../helpers/vendor-test.utils";

configurePlatformTestSecrets();

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function registerWithIdentifiers(input: { businessName: string; mobile: string; email: string; gstin: string }) {
  const request = supertest(app);
  const plan = await testRegistrationPlan();
  const response = await request.post("/api/v1/auth/register").send({
    businessName: input.businessName,
    ownerName: "Lifecycle Owner",
    mobile: input.mobile,
    email: input.email,
    gstin: input.gstin,
    password: "Password@123",
    ...plan
  });
  return { request, response };
}

test("P2A-02A: Super Admin can suspend/reactivate tenant and active sessions fail closed", async () => {
  const tenant = await registerTenant();
  const admin = await createPlatformAdminSession("SUPER_ADMIN");
  const support = await createPlatformAdminSession("SUPPORT_ADMIN");
  const subscriptionBefore = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: tenant.tenantId } });

  const supportAttempt = await support.request
    .post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/suspend`)
    .set(auth(support.token))
    .send({ reason: "Support must not mutate tenant lifecycle" });
  assert.equal(supportAttempt.status, 403);
  assert.equal(supportAttempt.body.error.code, "PLATFORM_ADMIN_FORBIDDEN");

  const suspended = await admin.request
    .post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/suspend`)
    .set(auth(admin.token))
    .send({ reason: "Security review hold" });
  assert.equal(suspended.status, 200, JSON.stringify(suspended.body));
  assert.equal(suspended.body.data.lifecycleStatus, "SUSPENDED");

  const dbTenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenant.tenantId } });
  assert.equal(dbTenant.status, "INACTIVE");
  assert.equal(dbTenant.deletedAt, null);
  assert.equal(await prisma.session.count({ where: { tenantId: tenant.tenantId, status: "ACTIVE" } }), 0);

  const staleToken = await tenant.request.get("/api/v1/subscription/me").set(auth(tenant.token));
  assert.equal(staleToken.status, 401);
  assert.equal(staleToken.body.error.code, "AUTH_UNAUTHORIZED");

  const blockedLogin = await tenant.request.post("/api/v1/auth/login").send({ identifier: tenant.mobile, password: "Password@123" });
  assert.equal(blockedLogin.status, 403, JSON.stringify(blockedLogin.body));
  assert.equal(blockedLogin.body.error.code, "TENANT_ACCESS_DISABLED");

  const subscriptionDuring = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: tenant.tenantId } });
  assert.equal(subscriptionDuring.status, subscriptionBefore.status);
  assert.equal(subscriptionDuring.planId, subscriptionBefore.planId);
  assert.equal(subscriptionDuring.trialEndsAt?.getTime(), subscriptionBefore.trialEndsAt?.getTime());

  const reactivated = await admin.request
    .post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/reactivate`)
    .set(auth(admin.token))
    .send({ reason: "Security review completed" });
  assert.equal(reactivated.status, 200, JSON.stringify(reactivated.body));
  assert.equal(reactivated.body.data.lifecycleStatus, "ACTIVE");

  const loginAfter = await tenant.request.post("/api/v1/auth/login").send({ identifier: tenant.mobile, password: "Password@123" });
  assert.equal(loginAfter.status, 200, JSON.stringify(loginAfter.body));

  const auditActions = await prisma.platformAdminAuditLog.findMany({
    where: { tenantId: tenant.tenantId, action: { in: ["TENANT_SUSPENDED", "TENANT_REACTIVATED"] } },
    select: { action: true }
  });
  assert.deepEqual(new Set(auditActions.map((row) => row.action)), new Set(["TENANT_SUSPENDED", "TENANT_REACTIVATED"]));
});

test("P2A-02A: scheduled deletion requires exact confirmation and can be cancelled inside recovery window", async () => {
  const originalDays = process.env.TENANT_DELETION_RECOVERY_DAYS;
  process.env.TENANT_DELETION_RECOVERY_DAYS = "7";
  try {
    const tenant = await registerTenant();
    const admin = await createPlatformAdminSession("SUPER_ADMIN");
    const businessName = (await prisma.tenant.findUniqueOrThrow({ where: { id: tenant.tenantId } })).businessName;

    const mismatch = await admin.request
      .post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/deletion-schedule`)
      .set(auth(admin.token))
      .send({ reason: "Duplicate test registration", confirmBusinessName: `${businessName} wrong` });
    assert.equal(mismatch.status, 400);
    assert.equal(mismatch.body.error.code, "TENANT_DELETE_CONFIRMATION_MISMATCH");

    const scheduled = await admin.request
      .post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/deletion-schedule`)
      .set(auth(admin.token))
      .send({ reason: "Duplicate test registration", confirmBusinessName: businessName });
    assert.equal(scheduled.status, 200, JSON.stringify(scheduled.body));
    assert.equal(scheduled.body.data.lifecycleStatus, "DELETION_SCHEDULED");
    assert.ok(new Date(scheduled.body.data.deletionEffectiveAt).getTime() > Date.now());

    const ownerDuringRecovery = await prisma.user.findUniqueOrThrow({ where: { id: tenant.userId } });
    assert.equal(ownerDuringRecovery.mobile, tenant.mobile);
    assert.equal(ownerDuringRecovery.deletedAt, null);
    const tenantDuringRecovery = await prisma.tenant.findUniqueOrThrow({ where: { id: tenant.tenantId } });
    assert.equal(tenantDuringRecovery.deletedAt, null);
    assert.equal(tenantDuringRecovery.status, "INACTIVE");

    const cancelled = await admin.request
      .post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/deletion-cancel`)
      .set(auth(admin.token))
      .send({ reason: "Customer confirmed account should remain" });
    assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
    assert.equal(cancelled.body.data.lifecycleStatus, "ACTIVE");

    const tenantAfterCancel = await prisma.tenant.findUniqueOrThrow({ where: { id: tenant.tenantId } });
    assert.equal(tenantAfterCancel.status, "ACTIVE");
    assert.equal(tenantAfterCancel.deletedAt, null);
    const loginAfterCancel = await tenant.request.post("/api/v1/auth/login").send({ identifier: tenant.mobile, password: "Password@123" });
    assert.equal(loginAfterCancel.status, 200, JSON.stringify(loginAfterCancel.body));
  } finally {
    if (originalDays !== undefined) process.env.TENANT_DELETION_RECOVERY_DAYS = originalDays;
    else delete process.env.TENANT_DELETION_RECOVERY_DAYS;
  }
});

test("P2A-02A: permanent finalization is deadline-checked, concurrent-safe, tenant-isolated and releases identifiers", async () => {
  const originalDays = process.env.TENANT_DELETION_RECOVERY_DAYS;
  process.env.TENANT_DELETION_RECOVERY_DAYS = "7";
  try {
    const admin = await createPlatformAdminSession("SUPER_ADMIN");
    const controlTenant = await registerTenant();
    const controlUserBefore = await prisma.user.findUniqueOrThrow({ where: { id: controlTenant.userId } });

    const mobile = randomMobile();
    const email = `tenant_lifecycle_${Date.now()}_${Math.floor(Math.random() * 100000)}@example.com`;
    const gstin = randomGstin();
    const businessName = `Lifecycle Delete ${Date.now()}`;
    const first = await registerWithIdentifiers({ businessName, mobile, email, gstin });
    assert.equal(first.response.status, 201, JSON.stringify(first.response.body));
    const tenantId = first.response.body.data.tenant.id as string;
    const userId = first.response.body.data.user.id as string;

    const scheduled = await admin.request
      .post(`/api/v1/platform-admin/tenants/${tenantId}/deletion-schedule`)
      .set(auth(admin.token))
      .send({ reason: "Confirmed duplicate tenant", confirmBusinessName: businessName });
    assert.equal(scheduled.status, 200, JSON.stringify(scheduled.body));

    const earlyFinalize = await admin.request
      .post(`/api/v1/platform-admin/tenants/${tenantId}/deletion-finalize`)
      .set(auth(admin.token))
      .send({ reason: "Must respect recovery period", confirmBusinessName: businessName });
    assert.equal(earlyFinalize.status, 409, JSON.stringify(earlyFinalize.body));
    assert.equal(earlyFinalize.body.error.code, "TENANT_DELETION_RECOVERY_ACTIVE");

    const scheduleAudit = await prisma.platformAdminAuditLog.findFirstOrThrow({
      where: { tenantId, action: "TENANT_DELETION_SCHEDULED" },
      orderBy: { createdAt: "desc" }
    });
    await prisma.platformAdminAuditLog.update({
      where: { id: scheduleAudit.id },
      data: {
        newValue: {
          lifecycleStatus: "DELETION_SCHEDULED",
          status: "INACTIVE",
          deletionScheduledAt: scheduleAudit.createdAt.toISOString(),
          deletionEffectiveAt: new Date(Date.now() - 60_000).toISOString(),
          previousLifecycleStatus: "ACTIVE"
        }
      }
    });

    const wrongConfirmation = await admin.request
      .post(`/api/v1/platform-admin/tenants/${tenantId}/deletion-finalize`)
      .set(auth(admin.token))
      .send({ reason: "Finalize duplicate tenant", confirmBusinessName: "wrong tenant" });
    assert.equal(wrongConfirmation.status, 400);
    assert.equal(wrongConfirmation.body.error.code, "TENANT_DELETE_CONFIRMATION_MISMATCH");

    const finalizeRequests = [0, 1].map(() => admin.request
      .post(`/api/v1/platform-admin/tenants/${tenantId}/deletion-finalize`)
      .set(auth(admin.token))
      .send({ reason: "Finalize duplicate tenant", confirmBusinessName: businessName }));
    const finalized = await Promise.all(finalizeRequests);
    assert.deepEqual(finalized.map((result) => result.status).sort(), [200, 200], finalized.map((result) => JSON.stringify(result.body)).join("\n"));
    assert.ok(finalized.every((result) => result.body.data.lifecycleStatus === "PERMANENTLY_DELETED"));
    assert.equal(finalized.filter((result) => result.body.data.identifiersReleased === true).length, 1);
    assert.equal(finalized.filter((result) => result.body.data.alreadyFinalized === true).length, 1);

    const deletedTenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    assert.equal(deletedTenant.status, "INACTIVE");
    assert.ok(deletedTenant.deletedAt);
    assert.equal(deletedTenant.gstin, null);
    assert.match(deletedTenant.businessName, /^Deleted Tenant /);

    const deletedUser = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    assert.equal(deletedUser.status, "INACTIVE");
    assert.ok(deletedUser.deletedAt);
    assert.equal(deletedUser.email, null);
    assert.equal(deletedUser.mobile, `deleted-${userId}`);
    assert.equal(deletedUser.fullName, "Deleted User");

    assert.equal(await prisma.platformAdminAuditLog.count({ where: { tenantId, action: "TENANT_PERMANENTLY_DELETED" } }), 1);

    const controlTenantAfter = await prisma.tenant.findUniqueOrThrow({ where: { id: controlTenant.tenantId } });
    const controlUserAfter = await prisma.user.findUniqueOrThrow({ where: { id: controlTenant.userId } });
    assert.equal(controlTenantAfter.status, "ACTIVE");
    assert.equal(controlTenantAfter.deletedAt, null);
    assert.equal(controlUserAfter.mobile, controlUserBefore.mobile);
    assert.equal(controlUserAfter.email, controlUserBefore.email);

    const replay = await admin.request
      .post(`/api/v1/platform-admin/tenants/${tenantId}/deletion-finalize`)
      .set(auth(admin.token))
      .send({ reason: "Safe retry after finalization", confirmBusinessName: businessName });
    assert.equal(replay.status, 200, JSON.stringify(replay.body));
    assert.equal(replay.body.data.alreadyFinalized, true);

    const second = await registerWithIdentifiers({
      businessName: `${businessName} Re-registered`,
      mobile,
      email,
      gstin
    });
    assert.equal(second.response.status, 201, JSON.stringify(second.response.body));
    assert.notEqual(second.response.body.data.tenant.id, tenantId);
  } finally {
    if (originalDays !== undefined) process.env.TENANT_DELETION_RECOVERY_DAYS = originalDays;
    else delete process.env.TENANT_DELETION_RECOVERY_DAYS;
  }
});

test("P2A-02A: zero recovery days allows immediate scheduling and finalization", async () => {
  const originalDays = process.env.TENANT_DELETION_RECOVERY_DAYS;
  process.env.TENANT_DELETION_RECOVERY_DAYS = "0";

  try {
    const admin = await createPlatformAdminSession("SUPER_ADMIN");
    const businessName = `Immediate Delete ${Date.now()}`;
    const registered = await registerWithIdentifiers({
      businessName,
      mobile: randomMobile(),
      email: `immediate_${Date.now()}@example.com`,
      gstin: randomGstin()
    });
    assert.equal(registered.response.status, 201, JSON.stringify(registered.response.body));
    const tenantId = registered.response.body.data.tenant.id as string;

    const scheduled = await admin.request
      .post(`/api/v1/platform-admin/tenants/${tenantId}/deletion-schedule`)
      .set(auth(admin.token))
      .send({ reason: "Immediate delete test", confirmBusinessName: businessName });
    assert.equal(scheduled.status, 200, JSON.stringify(scheduled.body));
    assert.equal(scheduled.body.data.lifecycleStatus, "DELETION_SCHEDULED");
    assert.equal(scheduled.body.data.recoveryDays, 0);

    // With 0 recovery days, finalization succeeds immediately without manual timestamp adjustments
    const finalized = await admin.request
      .post(`/api/v1/platform-admin/tenants/${tenantId}/deletion-finalize`)
      .set(auth(admin.token))
      .send({ reason: "Immediate delete confirmation", confirmBusinessName: businessName });
    assert.equal(finalized.status, 200, JSON.stringify(finalized.body));
    assert.equal(finalized.body.data.lifecycleStatus, "PERMANENTLY_DELETED");
    assert.equal(finalized.body.data.identifiersReleased, true);

    const deleted = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    assert.ok(deleted.deletedAt);
    assert.equal(deleted.status, "INACTIVE");
  } finally {
    if (originalDays !== undefined) {
      process.env.TENANT_DELETION_RECOVERY_DAYS = originalDays;
    } else {
      delete process.env.TENANT_DELETION_RECOVERY_DAYS;
    }
  }
});

