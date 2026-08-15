import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant, createVendor } from "../helpers/vendor-test.utils";

test("integration: Prism Johnson scenario — Vendor Advance Payment -> Purchase -> Advance Settlement -> Remaining Cash Payment", async () => {
  const { request, token, tenantId } = await registerTenant();

  // 1. Create Vendor: "Prism Johnson"
  const vendorRes = await createVendor(token, { name: `Prism Johnson ${Date.now()}` });
  assert.equal(vendorRes.status, 201);
  const vendorId = vendorRes.body.data.id as string;

  // Verify initial vendor summary (0 outstanding, 0 advance)
  let summary = await prisma.vendorAccountSummary.findFirst({ where: { tenantId, vendorId } });
  assert.equal(Number(summary?.currentOutstanding ?? 0), 0);
  assert.equal(Number(summary?.availableAdvance ?? 0), 0);

  // 2. Advance Payment = ₹5,76,000 via BANK_TRANSFER (Purpose: ADVANCE)
  const paymentRes = await request
    .post("/api/v1/vendor-payments")
    .set("Authorization", `Bearer ${token}`)
    .send({
      vendorId,
      amount: 576000,
      paymentMethod: "BANK_TRANSFER",
      paymentDate: new Date().toISOString(),
      purpose: "ADVANCE",
      idempotencyKey: `prism-adv-${Date.now()}`,
      notes: "Advance payment for cement order"
    });
  console.log("PAYMENT 1 RES:", paymentRes.status, JSON.stringify(paymentRes.body));
  assert.equal(paymentRes.status, 201);

  // Verify summary after advance payment: outstanding = 0, availableAdvance = 576000
  summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(Number(summary.currentOutstanding), 0);
  assert.equal(Number(summary.availableAdvance), 576000);

  // Verify VendorLedger entry: entryType = PAYMENT, credit = 576000
  const paymentLedger = await prisma.vendorLedger.findFirstOrThrow({
    where: { tenantId, vendorId, referenceType: "PAYMENT" }
  });
  assert.equal(Number(paymentLedger.credit), 576000);

  // 3. Purchase Material = ₹6,00,000 (Use Advance = true)
  // Create test plant, unit, material, and userPlant mapping
  const plant = await prisma.plant.create({
    data: {
      tenantId,
      name: `Main Plant ${Date.now()}`,
      address: "Factory Road",
      state: "Madhya Pradesh",
      district: "Rewa",
      status: "ACTIVE"
    }
  });
  const unit = await prisma.unit.create({
    data: { tenantId, name: "Bags", code: `BAG-${Date.now()}` }
  });
  const material = await prisma.materialType.create({
    data: { tenantId, name: "Cement", unitId: unit.id, description: "OPC 53" }
  });
  await prisma.userPlant.create({
    data: { tenantId, userId: (await prisma.user.findFirstOrThrow({ where: { tenantId } })).id, plantId: plant.id, isActive: true }
  });

  const purchaseRes = await request
    .post("/api/v1/material-purchases")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId: plant.id,
      vendorId,
      materialId: material.id,
      unitId: unit.id,
      quantity: 1000,
      rate: 600,
      materialAmount: 600000,
      transportCost: 0,
      totalAmount: 600000,
      paymentStatus: "DUE",
      paidAmount: 0,
      dueAmount: 600000,
      purchaseDate: new Date().toISOString(),
      useAdvance: true,
      idempotencyKey: `prism-pur-${Date.now()}`
    });
  if (purchaseRes.status !== 201) console.log("PURCHASE RES ERROR:", purchaseRes.status, purchaseRes.body);
  assert.equal(purchaseRes.status, 201);
  const purchaseId = (purchaseRes.body.data.id ?? purchaseRes.body.data.purchase?.id) as string;

  // Verify Purchase record: totalAmount = 600000, paidAmount = 0, advanceApplied = 576000, dueAmount = 24000, paymentStatus = PARTIAL
  const purchase = await prisma.materialPurchase.findFirstOrThrow({ where: { tenantId, id: purchaseId } });
  assert.equal(Number(purchase.totalAmount), 600000);
  assert.equal(Number(purchase.paidAmount), 0);
  assert.equal(Number(purchase.advanceApplied), 576000);
  assert.equal(Number(purchase.dueAmount), 24000);
  assert.equal(purchase.paymentStatus, "PARTIAL");

  // Verify AdvanceSettlement record created
  const settlement = await prisma.advanceSettlement.findFirstOrThrow({
    where: { tenantId, vendorId, purchaseId }
  });
  assert.equal(Number(settlement.amount), 576000);
  assert.equal(settlement.status, "ACTIVE");
  assert.equal(settlement.settlementType, "VENDOR_PURCHASE");

  // Verify Summary after purchase & advance settlement: currentOutstanding = 24000, availableAdvance = 0
  summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(Number(summary.currentOutstanding), 24000);
  assert.equal(Number(summary.availableAdvance), 0);

  // Verify ADVANCE_APPLIED ledger entry created (debit = 0, credit = 576000)
  const appliedLedger = await prisma.vendorLedger.findFirstOrThrow({
    where: { tenantId, vendorId, entryType: "ADVANCE_APPLIED" }
  });
  assert.equal(Number(appliedLedger.credit), 576000);

  // Verify NO CashierLedger entry for advance application
  const cashierEntriesForAdvance = await prisma.cashierLedger.findMany({
    where: { tenantId, referenceType: "MATERIAL_PURCHASE", referenceId: purchaseId }
  });
  assert.equal(cashierEntriesForAdvance.length, 0);

  // 4. Pay remaining ₹24,000 via CASH (with cashier)
  const cashierRes = await request
    .post("/api/v1/cashiers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      userId: (await prisma.user.findFirstOrThrow({ where: { tenantId } })).id,
      plantId: plant.id,
      openingBalance: 5000,
      isActive: true
    });
  assert.equal(cashierRes.status, 201);
  const cashierId = cashierRes.body.data.id as string;

  const finalPaymentRes = await request
    .post("/api/v1/vendor-payments")
    .set("Authorization", `Bearer ${token}`)
    .send({
      vendorId,
      amount: 24000,
      paymentMethod: "CASH",
      paymentDate: new Date().toISOString(),
      plantId: plant.id,
      cashierId,
      purpose: "AUTO",
      idempotencyKey: `prism-rem-${Date.now()}`,
      notes: "Remaining balance payment"
    });
  assert.equal(finalPaymentRes.status, 201);

  // Verify final summary: currentOutstanding = 0, availableAdvance = 0
  summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(Number(summary.currentOutstanding), 0);
  assert.equal(Number(summary.availableAdvance), 0);

  const allCashierLedger = await prisma.cashierLedger.findMany({ where: { tenantId, cashierId } });
  const cashierLedger = allCashierLedger.filter((row) => row.referenceType === "VENDOR_PAYMENT");
  assert.equal(cashierLedger.length, 1);
  assert.equal(Number(cashierLedger[0].debitAmount), 24000);

  // 5. Verify Advance Payment Reversal Guard (Attempt to reverse initial 576000 payment when advance was consumed)
  const paymentIdToReverse = (paymentRes.body.data.payment?.id ?? paymentRes.body.data.id) as string;
  const badReversal = await request
    .post(`/api/v1/vendor-payments/${paymentIdToReverse}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "Accidental payment entry" });

  assert.equal(badReversal.status, 400);
  assert.equal(badReversal.body.error.code, "VENDOR_PAYMENT_ADVANCE_CONSUMED");
});

test("integration: full advance settlement keeps purchase PAID with zero cash movement", async () => {
  const { request, token, tenantId } = await registerTenant();

  const vendorRes = await createVendor(token, { name: `Prism Johnson Full Advance ${Date.now()}` });
  assert.equal(vendorRes.status, 201);
  const vendorId = vendorRes.body.data.id as string;

  const advancePaymentRes = await request
    .post("/api/v1/vendor-payments")
    .set("Authorization", `Bearer ${token}`)
    .send({
      vendorId,
      amount: 576000,
      paymentMethod: "BANK_TRANSFER",
      paymentDate: new Date().toISOString(),
      purpose: "ADVANCE",
      idempotencyKey: `prism-full-adv-${Date.now()}`,
      notes: "Advance payment for full-settlement purchase"
    });
  assert.equal(advancePaymentRes.status, 201);

  const plant = await prisma.plant.create({
    data: {
      tenantId,
      name: `Full Advance Plant ${Date.now()}`,
      address: "Factory Road",
      state: "Madhya Pradesh",
      district: "Rewa",
      status: "ACTIVE"
    }
  });
  const unit = await prisma.unit.create({
    data: { tenantId, name: "Bags", code: `BAG-FULL-${Date.now()}` }
  });
  const material = await prisma.materialType.create({
    data: { tenantId, name: "Cement", unitId: unit.id, description: "OPC 53" }
  });
  await prisma.userPlant.create({
    data: { tenantId, userId: (await prisma.user.findFirstOrThrow({ where: { tenantId } })).id, plantId: plant.id, isActive: true }
  });

  const purchaseKey = `prism-full-pur-${Date.now()}`;
  const purchaseRes = await request
    .post("/api/v1/material-purchases")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId: plant.id,
      vendorId,
      materialId: material.id,
      unitId: unit.id,
      quantity: 500,
      rate: 285,
      materialAmount: 142500,
      transportCost: 0,
      totalAmount: 142500,
      paymentStatus: "PAID",
      paidAmount: 0,
      useAdvance: true,
      advanceApplyAmount: 142500,
      purchaseDate: new Date().toISOString(),
      idempotencyKey: purchaseKey
    });
  assert.equal(purchaseRes.status, 201);
  const purchaseId = (purchaseRes.body.data.id ?? purchaseRes.body.data.purchase?.id) as string;

  const purchase = await prisma.materialPurchase.findFirstOrThrow({ where: { tenantId, id: purchaseId } });
  assert.equal(Number(purchase.totalAmount), 142500);
  assert.equal(Number(purchase.paidAmount), 0);
  assert.equal(Number(purchase.advanceApplied), 142500);
  assert.equal(Number(purchase.dueAmount), 0);
  assert.equal(purchase.paymentStatus, "PAID");

  const summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(Number(summary.availableAdvance), 433500);
  assert.equal(Number(summary.currentOutstanding), 0);

  const linkedPayment = await prisma.vendorPayment.findFirst({ where: { tenantId, vendorId, idempotencyKey: `${purchaseKey}:pay` } });
  assert.equal(linkedPayment, null);
});

test("integration: Vendor Opening Balance (WE_OWE and ADVANCE)", async () => {
  const { request, token, tenantId } = await registerTenant();

  // Test Vendor Opening Balance WE_OWE
  const resOwe = await request
    .post("/api/v1/vendors")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: `Vendor We Owe ${Date.now()}`,
      openingBalance: {
        amount: 50000,
        balanceType: "WE_OWE",
        remarks: "Historical liability"
      }
    });
  assert.equal(resOwe.status, 201);
  const vendorOweId = resOwe.body.data.id as string;

  const sumOwe = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId: vendorOweId } });
  assert.equal(Number(sumOwe.currentOutstanding), 50000);
  assert.equal(Number(sumOwe.availableAdvance), 0);

  const ledgerOwe = await prisma.vendorLedger.findFirstOrThrow({ where: { tenantId, vendorId: vendorOweId, entryType: "OPENING_BALANCE" } });
  assert.equal(Number(ledgerOwe.debit), 50000);

  // Test Vendor Opening Balance ADVANCE
  const resAdv = await request
    .post("/api/v1/vendors")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: `Vendor Advance ${Date.now()}`,
      openingBalance: {
        amount: 30000,
        balanceType: "ADVANCE",
        remarks: "Pre-paid balance"
      }
    });
  assert.equal(resAdv.status, 201);
  const vendorAdvId = resAdv.body.data.id as string;

  const sumAdv = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId: vendorAdvId } });
  assert.equal(Number(sumAdv.currentOutstanding), 0);
  assert.equal(Number(sumAdv.availableAdvance), 30000);

  const ledgerAdv = await prisma.vendorLedger.findFirstOrThrow({ where: { tenantId, vendorId: vendorAdvId, entryType: "OPENING_BALANCE" } });
  assert.equal(Number(ledgerAdv.credit), 30000);
});

test("integration: vendor opening balances do not create payments or cashier movement", async () => {
  const { request, token, tenantId } = await registerTenant();

  const dueRes = await request
    .post("/api/v1/vendors")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: `Vendor Opening Due ${Date.now()}`,
      openingBalance: {
        amount: 60000,
        balanceType: "WE_OWE",
        asOfDate: "2026-08-15T00:00:00.000Z",
        remarks: "Historical liability"
      }
    });
  assert.equal(dueRes.status, 201);
  const dueVendorId = dueRes.body.data.id as string;

  const dueSummary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId: dueVendorId } });
  assert.equal(Number(dueSummary.currentOutstanding), 60000);
  assert.equal(Number(dueSummary.availableAdvance), 0);
  assert.equal(await prisma.vendorPayment.count({ where: { tenantId, vendorId: dueVendorId } }), 0);
  assert.equal(await prisma.cashierLedger.count({ where: { tenantId, referenceType: "VENDOR_PAYMENT" } }), 0);

  const dueDetailRes = await request.get(`/api/v1/vendors/${dueVendorId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(dueDetailRes.status, 200);
  assert.equal(dueDetailRes.body.data.openingBalance.balanceType, "WE_OWE");
  assert.equal(Number(dueDetailRes.body.data.openingBalance.amount), 60000);
  assert.equal(dueDetailRes.body.data.openingBalance.asOfDate, "2026-08-15T00:00:00.000Z");
  const dueLedger = await prisma.vendorLedger.findFirstOrThrow({ where: { tenantId, vendorId: dueVendorId, entryType: "OPENING_BALANCE" } });
  assert.equal(Number(dueLedger.debit), 60000);
  assert.equal(Number(dueLedger.credit), 0);
  assert.equal(new Date(dueLedger.createdAt).toISOString(), "2026-08-15T00:00:00.000Z");

  const advanceRes = await request
    .post("/api/v1/vendors")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: `Vendor Opening Advance ${Date.now()}`,
      openingBalance: {
        amount: 50000,
        balanceType: "ADVANCE",
        asOfDate: "2026-08-15T00:00:00.000Z",
        remarks: "Pre-paid balance"
      }
    });
  assert.equal(advanceRes.status, 201);
  const advanceVendorId = advanceRes.body.data.id as string;

  const advanceSummary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId: advanceVendorId } });
  assert.equal(Number(advanceSummary.currentOutstanding), 0);
  assert.equal(Number(advanceSummary.availableAdvance), 50000);
  assert.equal(await prisma.vendorPayment.count({ where: { tenantId, vendorId: advanceVendorId } }), 0);
  assert.equal(await prisma.cashierLedger.count({ where: { tenantId, referenceType: "VENDOR_PAYMENT" } }), 0);

  const advanceDetailRes = await request.get(`/api/v1/vendors/${advanceVendorId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(advanceDetailRes.status, 200);
  assert.equal(advanceDetailRes.body.data.openingBalance.balanceType, "ADVANCE");
  assert.equal(Number(advanceDetailRes.body.data.openingBalance.amount), 50000);
  assert.equal(advanceDetailRes.body.data.openingBalance.asOfDate, "2026-08-15T00:00:00.000Z");
  const advanceLedger = await prisma.vendorLedger.findFirstOrThrow({ where: { tenantId, vendorId: advanceVendorId, entryType: "OPENING_BALANCE" } });
  assert.equal(Number(advanceLedger.debit), 0);
  assert.equal(Number(advanceLedger.credit), 50000);
  assert.equal(new Date(advanceLedger.createdAt).toISOString(), "2026-08-15T00:00:00.000Z");
});
