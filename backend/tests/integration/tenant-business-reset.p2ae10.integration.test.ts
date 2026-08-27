import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";
import { registerTenant } from "../helpers/vendor-test.utils";

configurePlatformTestSecrets();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

test("P2A-E10: Super Admin reset wipes business rows but preserves identity, subscription and trial history", async () => {
  const tenant = await registerTenant();
  const admin = await createPlatformAdminSession("SUPER_ADMIN");
  const tenantBefore = await prisma.tenant.findUniqueOrThrow({ where: { id: tenant.tenantId } });
  const subscriptionBefore = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: tenant.tenantId } });
  const userBefore = await prisma.user.findUniqueOrThrow({ where: { id: tenant.userId } });

  const plant = await prisma.plant.create({
    data: {
      tenantId: tenant.tenantId,
      name: `Reset Plant ${Date.now()}`,
      address: "Reset Test Road",
      state: "Madhya Pradesh",
      district: "Singrauli",
      isDefault: true
    }
  });
  await prisma.userPlant.create({ data: { tenantId: tenant.tenantId, userId: tenant.userId, plantId: plant.id, isActive: true } });
  await prisma.session.updateMany({ where: { tenantId: tenant.tenantId, status: "ACTIVE" }, data: { activePlantId: plant.id } });
  const customer = await prisma.customer.create({ data: { tenantId: tenant.tenantId, name: `Reset Customer ${Date.now()}` } });
  const unit = await prisma.unit.create({ data: { tenantId: tenant.tenantId, name: `Bag ${Date.now()}`, code: `BG${Math.floor(Math.random() * 99999)}` } });
  const material = await prisma.materialType.create({ data: { tenantId: tenant.tenantId, name: `Cement ${Date.now()}`, unitId: unit.id } });
  await prisma.materialStock.create({ data: { tenantId: tenant.tenantId, plantId: plant.id, materialId: material.id, unitId: unit.id, currentQuantity: 25 } });

  const preview = await admin.request
    .get(`/api/v1/platform-admin/tenants/${tenant.tenantId}/business-reset/preview`)
    .set(auth(admin.token));
  assert.equal(preview.status, 200, JSON.stringify(preview.body));
  assert.equal(preview.body.data.businessName, tenantBefore.businessName);
  assert.ok(preview.body.data.rowCountManifest.total >= 5);
  assert.equal(preview.body.data.rowCountManifest.Plant, 1);
  assert.equal(preview.body.data.rowCountManifest.Customer, 1);

  const reset = await admin.request
    .post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/business-reset`)
    .set(auth(admin.token))
    .send({
      reason: "Clear trial/demo data before real production use",
      confirmBusinessName: tenantBefore.businessName,
      confirmationText: "RESET",
      idempotencyKey: randomUUID()
    });
  assert.equal(reset.status, 200, JSON.stringify(reset.body));
  assert.equal(reset.body.data.status, "COMPLETED");
  assert.ok(Number(reset.body.data.rowCountManifest.total) >= 5);

  assert.equal(await prisma.plant.count({ where: { tenantId: tenant.tenantId } }), 0);
  assert.equal(await prisma.userPlant.count({ where: { tenantId: tenant.tenantId } }), 0);
  assert.equal(await prisma.customer.count({ where: { tenantId: tenant.tenantId } }), 0);
  assert.equal(await prisma.materialType.count({ where: { tenantId: tenant.tenantId } }), 0);
  assert.equal(await prisma.unit.count({ where: { tenantId: tenant.tenantId } }), 0);
  assert.equal(await prisma.materialStock.count({ where: { tenantId: tenant.tenantId } }), 0);

  const tenantAfter = await prisma.tenant.findUniqueOrThrow({ where: { id: tenant.tenantId } });
  const userAfter = await prisma.user.findUniqueOrThrow({ where: { id: tenant.userId } });
  const subscriptionAfter = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: tenant.tenantId } });
  const onboardingAfter = await prisma.onboardingStatus.findUniqueOrThrow({ where: { tenantId: tenant.tenantId } });

  assert.equal(tenantAfter.businessName, tenantBefore.businessName);
  assert.equal(tenantAfter.deletedAt, null);
  assert.equal(userAfter.mobile, userBefore.mobile);
  assert.equal(userAfter.email, userBefore.email);
  assert.equal(userAfter.deletedAt, null);
  assert.equal(subscriptionAfter.planId, subscriptionBefore.planId);
  assert.equal(subscriptionAfter.status, subscriptionBefore.status);
  assert.equal(subscriptionAfter.trialStartedAt?.getTime(), subscriptionBefore.trialStartedAt?.getTime());
  assert.equal(subscriptionAfter.trialEndsAt?.getTime(), subscriptionBefore.trialEndsAt?.getTime());
  assert.equal(onboardingAfter.plantSetupCompleted, false);
  assert.equal(onboardingAfter.masterSetupCompleted, false);
  assert.equal(onboardingAfter.completed, false);
  assert.equal(onboardingAfter.nextStep, "PLANT_SETUP");

  const sessions = await prisma.session.findMany({ where: { tenantId: tenant.tenantId } });
  assert.ok(sessions.every((row) => row.status === "REVOKED" && row.activePlantId === null));
  assert.equal(await prisma.platformAdminAuditLog.count({ where: { tenantId: tenant.tenantId, action: "TENANT_BUSINESS_DATA_RESET" } }), 1);
});

test("P2A-E10: reset requires exact tenant name and RESET keyword, and Support Admin cannot execute it", async () => {
  const tenant = await registerTenant();
  const superAdmin = await createPlatformAdminSession("SUPER_ADMIN");
  const support = await createPlatformAdminSession("SUPPORT_ADMIN");
  const businessName = (await prisma.tenant.findUniqueOrThrow({ where: { id: tenant.tenantId } })).businessName;

  const supportPreview = await support.request.get(`/api/v1/platform-admin/tenants/${tenant.tenantId}/business-reset/preview`).set(auth(support.token));
  assert.equal(supportPreview.status, 403);

  const wrongName = await superAdmin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/business-reset`).set(auth(superAdmin.token)).send({
    reason: "Test confirmation safety",
    confirmBusinessName: `${businessName} wrong`,
    confirmationText: "RESET",
    idempotencyKey: randomUUID()
  });
  assert.equal(wrongName.status, 400);
  assert.equal(wrongName.body.error.code, "TENANT_RESET_CONFIRMATION_MISMATCH");

  const wrongKeyword = await superAdmin.request.post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/business-reset`).set(auth(superAdmin.token)).send({
    reason: "Test confirmation safety",
    confirmBusinessName: businessName,
    confirmationText: "reset",
    idempotencyKey: randomUUID()
  });
  assert.equal(wrongKeyword.status, 400);
});
