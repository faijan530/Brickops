import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant, createVendor, ensureVendorSummaryWithOutstanding, testRegistrationPlan } from "../helpers/vendor-test.utils";

async function setupMaterialContext(tenantId: string, userId: string, request?: any, token?: string) {
  const plant = await prisma.plant.create({
    data: {
      tenantId,
      name: `Plant ${Date.now()}-${Math.random()}`,
      address: "A",
      state: "MP",
      district: "Rewa",
      status: "ACTIVE"
    }
  });

  const unit = await prisma.unit.create({
    data: { tenantId, name: `Bag ${Date.now()}`, code: `BG${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" }
  });

  const material = await prisma.materialType.create({
    data: { tenantId, name: `Cement ${Date.now()}`, unitId: unit.id, status: "ACTIVE" }
  });

  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });

  let cashierId: string | undefined;
  if (request && token) {
    const cashierRes = await request.post("/api/v1/cashiers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        userId,
        plantId: plant.id,
        openingBalance: 5000,
        isActive: true
      });
    cashierId = cashierRes.body.data.id;
  }

  return { plant, unit, material, cashierId };
}

test("integration: unallocated payment reversal reduces totalPaid, increases outstanding, and deletes ledger entry", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const created = await createVendor(token, { name: `Pay Vendor Reverse ${Date.now()}` });
  assert.equal(created.status, 201);
  const vendorId = created.body.data.id as string;

  await ensureVendorSummaryWithOutstanding(tenantId, vendorId, 2000);

  const payload = {
    vendorId,
    amount: 500,
    paymentMethod: "UPI",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `idem-reverse-${Date.now()}`,
    notes: "to be reversed"
  };

  const pRes = await request.post("/api/v1/vendor-payments").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(pRes.status, 201);
  const paymentId = pRes.body.data.id as string;

  // Let's verify ledger and summary
  let summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(String(summary.totalPaid), "500");
  assert.equal(String(summary.currentOutstanding), "1500");

  let ledger = await prisma.vendorLedger.findMany({ where: { tenantId, vendorId, referenceId: paymentId } });
  assert.equal(ledger.length, 1);

  // Call reverse endpoint
  const revRes = await request
    .post(`/api/v1/vendor-payments/${paymentId}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "incorrect entry" });
  assert.equal(revRes.status, 200);

  // Verify database state after reversal
  const paymentAfter = await prisma.vendorPayment.findFirst({ where: { id: paymentId } });
  assert.equal(paymentAfter, null);

  summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(String(summary.totalPaid), "0");
  assert.equal(String(summary.currentOutstanding), "2000");

  ledger = await prisma.vendorLedger.findMany({ where: { tenantId, vendorId, referenceId: paymentId } });
  assert.equal(ledger.length, 0);

  // Check audit log
  const audit = await prisma.auditLog.findFirst({
    where: { tenantId, action: "VENDOR_PAYMENT_REVERSED", entityId: paymentId }
  });
  assert.ok(audit);
  assert.equal((audit.newValue as any).reason, "incorrect entry");
});

test("integration: purchase-allocated payment reversal updates purchase dueAmount and payment status", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `Purchase Rev Vendor ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;

  const { plant, material, cashierId } = await setupMaterialContext(tenantId, userId, request, token);

  const purchaseKey = `purchase-rev-key-${Date.now()}`;
  const purchasePayload = {
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 10,
    rate: 100,
    transportCost: 50,
    paymentStatus: "PAID",
    paidAmount: 1050,
    paymentMethod: "CASH",
    purchaseDate: new Date().toISOString(),
    idempotencyKey: purchaseKey,
    cashierId
  };

  const purchaseRes = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send(purchasePayload);
  assert.equal(purchaseRes.status, 201);
  const purchaseId = purchaseRes.body.data.id as string;

  const paymentKey = `${purchaseKey}:pay`;
  const payment = await prisma.vendorPayment.findFirstOrThrow({
    where: { tenantId, idempotencyKey: paymentKey }
  });

  // Call reverse endpoint
  const revRes = await request
    .post(`/api/v1/vendor-payments/${payment.id}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "reverting payment allocation" });
  assert.equal(revRes.status, 200);

  // Check purchase status and amounts
  const purchaseAfter = await prisma.materialPurchase.findFirstOrThrow({ where: { tenantId, id: purchaseId } });
  assert.equal(String(purchaseAfter.paidAmount), "0");
  assert.equal(String(purchaseAfter.dueAmount), "1050");
  assert.equal(purchaseAfter.paymentStatus, "DUE");

  // Check vendor summary
  const summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(String(summary.totalPaid), "0");
  assert.equal(String(summary.currentOutstanding), "1050");
});

test("integration: legacy purchase payment reversal restores outstanding when appliedToOutstanding was defaulted to zero", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `Legacy Purchase Rev Vendor ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;

  const { plant, material, cashierId } = await setupMaterialContext(tenantId, userId, request, token);

  const purchaseKey = `legacy-purchase-rev-key-${Date.now()}`;
  const purchaseRes = await request
    .post("/api/v1/material-purchases")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId: plant.id,
      vendorId,
      materialId: material.id,
      quantity: 10,
      rate: 100,
      transportCost: 50,
      paymentStatus: "PAID",
      paidAmount: 1050,
      paymentMethod: "CASH",
      purchaseDate: new Date().toISOString(),
      idempotencyKey: purchaseKey,
      cashierId
    });
  assert.equal(purchaseRes.status, 201);
  const purchaseId = purchaseRes.body.data.id as string;

  const payment = await prisma.vendorPayment.findFirstOrThrow({
    where: { tenantId, idempotencyKey: `${purchaseKey}:pay` }
  });

  await prisma.vendorPayment.update({
    where: { id: payment.id },
    data: {
      appliedToOutstanding: 0,
      advanceCreated: 0
    }
  });

  const summaryBefore = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(String(summaryBefore.currentOutstanding), "0");

  const reverseRes = await request
    .post(`/api/v1/vendor-payments/${payment.id}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "legacy payment correction" });
  assert.equal(reverseRes.status, 200);

  const purchaseAfter = await prisma.materialPurchase.findFirstOrThrow({ where: { tenantId, id: purchaseId } });
  assert.equal(String(purchaseAfter.paidAmount), "0");
  assert.equal(String(purchaseAfter.dueAmount), "1050");
  assert.equal(purchaseAfter.paymentStatus, "DUE");

  const paymentAfter = await prisma.vendorPayment.findFirst({ where: { tenantId, id: payment.id } });
  assert.equal(paymentAfter, null);

  const paymentLedgerAfter = await prisma.vendorLedger.findMany({
    where: { tenantId, vendorId, referenceType: "PAYMENT", referenceId: payment.id }
  });
  assert.equal(paymentLedgerAfter.length, 0);

  const summaryAfter = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(String(summaryAfter.totalPurchase), "1050");
  assert.equal(String(summaryAfter.totalPaid), "0");
  assert.equal(String(summaryAfter.currentOutstanding), "1050");
  assert.equal(String(summaryAfter.availableAdvance), "0");
});

test("integration: payment reversal fails for wrong tenant or unauthorized plant access", async () => {
  const { request: requestA, token: tokenA, tenantId: tenantIdA, userId: userIdA } = await registerTenant();
  const { request: requestB, token: tokenB } = await registerTenant();

  const vendorResp = await createVendor(tokenA, { name: `Tenant A Vendor ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;

  const { plant, material, cashierId } = await setupMaterialContext(tenantIdA, userIdA, requestA, tokenA);

  const purchaseKey = `purchase-multi-${Date.now()}`;
  const purchasePayload = {
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 10,
    rate: 100,
    transportCost: 0,
    paymentStatus: "PAID",
    paidAmount: 1000,
    paymentMethod: "CASH",
    purchaseDate: new Date().toISOString(),
    idempotencyKey: purchaseKey,
    cashierId
  };

  const purchaseRes = await requestA.post("/api/v1/material-purchases").set("Authorization", `Bearer ${tokenA}`).send(purchasePayload);
  assert.equal(purchaseRes.status, 201);

  const paymentKey = `${purchaseKey}:pay`;
  const payment = await prisma.vendorPayment.findFirstOrThrow({
    where: { tenantId: tenantIdA, idempotencyKey: paymentKey }
  });

  // Try to reverse payment from Tenant B
  const revResWrongTenant = await requestB
    .post(`/api/v1/vendor-payments/${payment.id}/reverse`)
    .set("Authorization", `Bearer ${tokenB}`)
    .send({ reason: "stealing action" });
  assert.equal(revResWrongTenant.status, 404); // Should not find payment across tenants

  // Create a separate paid-trial tenant for the plant-access scenario.
  const restrictedUserMobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const acquisitionPlan = await testRegistrationPlan();
  const registerRestrictedRes = await requestA.post("/api/v1/auth/register").send({
    businessName: `Restricted Biz ${Date.now()}`,
    ownerName: "Restricted Manager",
    mobile: restrictedUserMobile,
    email: `restricted_${Date.now()}@example.com`,
    password: "Password@123",
    ...acquisitionPlan
  });
  assert.equal(registerRestrictedRes.status, 201);
  const restrictedToken = registerRestrictedRes.body.data.accessToken as string;
  const restrictedUserId = registerRestrictedRes.body.data.user.id as string;
  const restrictedTenantId = registerRestrictedRes.body.data.tenant.id as string;

  // Let's configure a different plant for the restricted user
  const otherPlant = await prisma.plant.create({
    data: {
      tenantId: restrictedTenantId,
      name: `Other Plant ${Date.now()}`,
      address: "B",
      state: "MP",
      district: "Rewa",
      status: "ACTIVE"
    }
  });

  // Assign user to otherPlant
  await prisma.userPlant.create({ data: { tenantId: restrictedTenantId, userId: restrictedUserId, plantId: otherPlant.id, isActive: true } });

  // Create a purchase and payment in the restricted tenant under the restricted plant
  const vendorRestricted = await prisma.vendor.create({ data: { tenantId: restrictedTenantId, name: `Restricted Vendor ${Date.now()}` } });
  const materialRestricted = await prisma.materialType.create({
    data: { tenantId: restrictedTenantId, name: `Cement ${Date.now()}`, unitId: (await prisma.unit.create({ data: { tenantId: restrictedTenantId, name: "Bag", code: `B${Date.now()}` } })).id }
  });

  const pKey = `p-restricted-${Date.now()}`;
  await prisma.materialPurchase.create({
    data: {
      tenantId: restrictedTenantId,
      plantId: otherPlant.id,
      vendorId: vendorRestricted.id,
      materialId: materialRestricted.id,
      unitId: materialRestricted.unitId,
      quantity: 5,
      rate: 100,
      materialAmount: 500,
      totalAmount: 500,
      paymentStatus: "PAID",
      paidAmount: 500,
      dueAmount: 0,
      purchaseDate: new Date(),
      idempotencyKey: pKey,
      createdBy: restrictedUserId
    }
  });

  const paymentRestricted = await prisma.vendorPayment.create({
    data: {
      tenantId: restrictedTenantId,
      vendorId: vendorRestricted.id,
      amount: 500,
      paymentMethod: "CASH",
      paymentDate: new Date(),
      idempotencyKey: `${pKey}:pay`,
      paidByUserId: restrictedUserId
    }
  });

  // Now, modify userPlants to only have access to a third plant (so they don't have access to otherPlant)
  const thirdPlant = await prisma.plant.create({
    data: {
      tenantId: restrictedTenantId,
      name: `Third Plant ${Date.now()}`,
      address: "C",
      state: "MP",
      district: "Rewa",
      status: "ACTIVE"
    }
  });

  // Delete relation with otherPlant, and create with thirdPlant
  await prisma.userPlant.deleteMany({ where: { tenantId: restrictedTenantId, userId: restrictedUserId, plantId: otherPlant.id } });
  await prisma.userPlant.create({ data: { tenantId: restrictedTenantId, userId: restrictedUserId, plantId: thirdPlant.id, isActive: true } });

  // Reversing should now fail with 403 PLANT_ACCESS_FORBIDDEN
  const revResForbidden = await requestA
    .post(`/api/v1/vendor-payments/${paymentRestricted.id}/reverse`)
    .set("Authorization", `Bearer ${restrictedToken}`)
    .send({ reason: "reversing forbidden" });
  assert.equal(revResForbidden.status, 403);
  assert.equal(revResForbidden.body.errorCode, "PLANT_ACCESS_FORBIDDEN");
});
