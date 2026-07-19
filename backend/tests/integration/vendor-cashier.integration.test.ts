import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";

const registerTenant = async (businessName: string) => {
  const request = supertest(app);
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const response = await request.post("/api/v1/auth/register").send({
    businessName,
    ownerName: "Vendor Cashier Owner",
    mobile,
    password: "Password@123"
  });

  if (response.status !== 201) throw new Error(`register failed: ${response.status}`);
  return {
    request,
    token: response.body.data.accessToken as string,
    tenantId: response.body.data.tenant.id as string,
    userId: response.body.data.user.id as string
  };
};

test("integration: vendor payment cashier debit and reversal flow", async () => {
  const { request, token, tenantId, userId } = await registerTenant(`Test Vendor Cashier Biz ${Date.now()}`);

  // Create two plants for the tenant
  const plantA = await prisma.plant.create({
    data: { tenantId, name: `Plant A ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  const plantB = await prisma.plant.create({
    data: { tenantId, name: `Plant B ${Date.now()}`, address: "B", state: "MP", district: "Satna", status: "ACTIVE" }
  });

  // Assign user to Plant A only
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plantA.id, isActive: true } });

  // Create active cashier in Plant A
  const cashierA = await prisma.cashier.create({
    data: {
      tenantId,
      userId,
      plantId: plantA.id,
      openingBalance: 15000.0,
      isActive: true,
      createdBy: userId
    }
  });

  // Create opening balance ledger entry
  await prisma.cashierLedger.create({
    data: {
      tenantId,
      plantId: plantA.id,
      cashierId: cashierA.id,
      transactionType: "OPENING_BALANCE",
      referenceType: "OPENING_BALANCE",
      referenceId: cashierA.id,
      creditAmount: 15000.0,
      debitAmount: 0.0,
      transactionDate: new Date(),
      status: "ACTIVE",
      remarks: "Opening Balance",
      createdBy: userId
    }
  });

  // Create a vendor
  const vendor = await prisma.vendor.create({
    data: { tenantId, name: `Vendor A ${Date.now()}`, mobile: "9876543210", status: "ACTIVE" }
  });

  // 1. Create cashier-linked vendor payment (CASH)
  const paymentPayload = {
    vendorId: vendor.id,
    amount: 5000.0,
    paymentMethod: "CASH",
    paymentDate: new Date().toISOString(),
    notes: "Vendor cash payment",
    plantId: plantA.id,
    cashierId: cashierA.id,
    idempotencyKey: `vp-${Date.now()}`
  };

  const createRes = await request
    .post("/api/v1/vendor-payments")
    .set("Authorization", `Bearer ${token}`)
    .send(paymentPayload);

  assert.equal(createRes.status, 201);
  const paymentId = createRes.body.data.id;

  // Verify VendorPayment in database
  const paymentRecord = await prisma.vendorPayment.findUniqueOrThrow({
    where: { id: paymentId }
  });
  assert.equal(paymentRecord.cashierId, cashierA.id);
  assert.equal(paymentRecord.plantId, plantA.id);

  // Verify CashierLedger debit entry is created
  const debitEntry = await prisma.cashierLedger.findFirst({
    where: {
      tenantId,
      cashierId: cashierA.id,
      referenceType: "VENDOR_PAYMENT",
      referenceId: paymentId
    }
  });
  assert.ok(debitEntry);
  assert.equal(Number(debitEntry.debitAmount), 5000.0);
  assert.equal(Number(debitEntry.creditAmount), 0.0);
  assert.equal(debitEntry.status, "ACTIVE");

  // Verify Cashier balance: Opening (15000) - Debit (5000) = 10000
  const summaryRes1 = await request
    .get(`/api/v1/cashiers/${cashierA.id}/summary`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(Number(summaryRes1.body.data.currentBalance), 10000.0);

  // 2. Retry the same request (Idempotency check)
  const retryRes = await request
    .post("/api/v1/vendor-payments")
    .set("Authorization", `Bearer ${token}`)
    .send(paymentPayload);
  assert.equal(retryRes.status, 200);

  // Assert no duplicate cashier ledger entry was created
  const debitCount = await prisma.cashierLedger.count({
    where: {
      tenantId,
      cashierId: cashierA.id,
      referenceType: "VENDOR_PAYMENT",
      referenceId: paymentId
    }
  });
  assert.equal(debitCount, 1);

  // 3. Test Reversal Flow
  const reverseRes = await request
    .post(`/api/v1/vendor-payments/${paymentId}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "Duplicate payment entry" });

  assert.equal(reverseRes.status, 200);

  // Verify original cashier ledger entry status is updated to REVERSED
  const updatedDebitEntry = await prisma.cashierLedger.findUniqueOrThrow({
    where: { id: debitEntry.id }
  });
  assert.equal(updatedDebitEntry.status, "REVERSED");

  // Verify reversal cashier ledger credit entry exists
  const reversalEntry = await prisma.cashierLedger.findFirst({
    where: {
      tenantId,
      cashierId: cashierA.id,
      transactionType: "VENDOR_PAYMENT_REVERSAL",
      referenceType: "VENDOR_PAYMENT",
      referenceId: paymentId
    }
  });
  assert.ok(reversalEntry);
  assert.equal(Number(reversalEntry.creditAmount), 5000.0);
  assert.equal(Number(reversalEntry.debitAmount), 0.0);
  assert.equal(reversalEntry.status, "REVERSED");
  assert.equal(reversalEntry.reversalOfLedgerId, debitEntry.id);

  // Verify Cashier balance is restored back to 15000.0
  const summaryRes2 = await request
    .get(`/api/v1/cashiers/${cashierA.id}/summary`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(Number(summaryRes2.body.data.currentBalance), 15000.0);

  // 4. Retry Reversal (Idempotency check)
  const retryReverseRes = await request
    .post(`/api/v1/vendor-payments/${paymentId}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "Duplicate payment entry" });
  assert.equal(retryReverseRes.status, 404); // Since vendor payment was already deleted in the DB!
});

test("integration: cashier selection validation and isolation rules", async () => {
  const tenantA = await registerTenant(`Tenant A Biz ${Date.now()}`);
  const tenantB = await registerTenant(`Tenant B Biz ${Date.now()}`);

  // Create Plant in Tenant A
  const plantA = await prisma.plant.create({
    data: { tenantId: tenantA.tenantId, name: `Plant A ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId: tenantA.tenantId, userId: tenantA.userId, plantId: plantA.id, isActive: true } });

  // Create Plant in Tenant B
  const plantB = await prisma.plant.create({
    data: { tenantId: tenantB.tenantId, name: `Plant B ${Date.now()}`, address: "B", state: "MP", district: "Satna", status: "ACTIVE" }
  });

  // Create cashier in Tenant B
  const cashierB = await prisma.cashier.create({
    data: {
      tenantId: tenantB.tenantId,
      userId: tenantB.userId,
      plantId: plantB.id,
      openingBalance: 1000.0,
      isActive: true,
      createdBy: tenantB.userId
    }
  });

  // Create Vendor in Tenant A
  const vendorA = await prisma.vendor.create({
    data: { tenantId: tenantA.tenantId, name: `Vendor ${Date.now()}`, mobile: "9988776655", status: "ACTIVE" }
  });

  // Try to create vendor payment in Tenant A using Tenant B's cashier (should fail due to 404/not found since it is cross-tenant)
  const crossTenantRes = await tenantA.request
    .post("/api/v1/vendor-payments")
    .set("Authorization", `Bearer ${tenantA.token}`)
    .send({
      vendorId: vendorA.id,
      amount: 1000,
      paymentMethod: "CASH",
      paymentDate: new Date().toISOString(),
      plantId: plantA.id,
      cashierId: cashierB.id,
      idempotencyKey: `vp-cross-${Date.now()}`
    });
  assert.equal(crossTenantRes.status, 404);

  // Try to create vendor payment in Tenant A without plantId when cashierId is selected (should fail)
  const missingPlantRes = await tenantA.request
    .post("/api/v1/vendor-payments")
    .set("Authorization", `Bearer ${tenantA.token}`)
    .send({
      vendorId: vendorA.id,
      amount: 1000,
      paymentMethod: "CASH",
      paymentDate: new Date().toISOString(),
      cashierId: cashierB.id,
      idempotencyKey: `vp-noplant-${Date.now()}`
    });
  assert.equal(missingPlantRes.status, 400);
});

test("integration: backward compatibility - vendor payment without cashier", async () => {
  const { request, token, tenantId, userId } = await registerTenant(`Backward Compatibility Biz ${Date.now()}`);

  const vendor = await prisma.vendor.create({
    data: { tenantId, name: `Vendor B ${Date.now()}`, mobile: "9876543211", status: "ACTIVE" }
  });

  const paymentPayload = {
    vendorId: vendor.id,
    amount: 2500.0,
    paymentMethod: "CASH",
    paymentDate: new Date().toISOString(),
    notes: "Payment with no cashier assigned",
    idempotencyKey: `vp-legacy-${Date.now()}`
  };

  const createRes = await request
    .post("/api/v1/vendor-payments")
    .set("Authorization", `Bearer ${token}`)
    .send(paymentPayload);

  assert.equal(createRes.status, 201);
  const paymentId = createRes.body.data.id;

  // Verify payment is saved with null cashierId
  const paymentRecord = await prisma.vendorPayment.findUniqueOrThrow({
    where: { id: paymentId }
  });
  assert.equal(paymentRecord.cashierId, null);
  assert.equal(paymentRecord.plantId, null);

  // Verify no cashier ledger entry exists for this payment
  const ledgerCount = await prisma.cashierLedger.count({
    where: {
      tenantId,
      referenceType: "VENDOR_PAYMENT",
      referenceId: paymentId
    }
  });
  assert.equal(ledgerCount, 0);
});
