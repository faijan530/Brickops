import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant, createVendor, ensureVendorSummaryWithOutstanding, randomGstin } from "../helpers/vendor-test.utils";

test("integration: vendor CRUD + audit logs", async () => {
  const { request, token, tenantId, userId } = await registerTenant();

  const created = await createVendor(token, { name: `Washim Traders ${Date.now()}`, gstin: randomGstin(), mobile: undefined });
  assert.equal(created.status, 201);

  const vendorId = created.body.data.id as string;

  const updated = await request
    .patch(`/api/v1/vendors/${vendorId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ district: "Rewa", notes: "priority" });
  assert.equal(updated.status, 200);

  const listed = await request.get("/api/v1/vendors?status=ALL&pageSize=100").set("Authorization", `Bearer ${token}`);
  assert.equal(listed.status, 200);
  assert.ok(listed.body.data.some((v: { id: string }) => v.id === vendorId));

  const removed = await request.delete(`/api/v1/vendors/${vendorId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(removed.status, 200);

  const logs = await prisma.auditLog.findMany({ where: { tenantId, userId, entityId: vendorId }, orderBy: { createdAt: "asc" } });
  const actions = logs.map((l) => l.action);
  assert.ok(actions.includes("VENDOR_CREATED"));
  assert.ok(actions.includes("VENDOR_UPDATED"));
  assert.ok(actions.includes("VENDOR_DISABLED"));
});

test("integration: payment creates ledger and updates summary with idempotency", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const created = await createVendor(token, { name: `Pay Vendor ${Date.now()}` });
  assert.equal(created.status, 201);
  const vendorId = created.body.data.id as string;

  await ensureVendorSummaryWithOutstanding(tenantId, vendorId, 1000);

  const key = `idem-${Date.now()}`;
  const payload = {
    vendorId,
    amount: 250,
    paymentMethod: "UPI",
    paymentDate: new Date().toISOString(),
    idempotencyKey: key,
    notes: "first payment"
  };

  const p1 = await request.post("/api/v1/vendor-payments").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(p1.status, 201);

  const p2 = await request.post("/api/v1/vendor-payments").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(p2.status, 200);

  const payments = await prisma.vendorPayment.findMany({ where: { tenantId, vendorId, idempotencyKey: key } });
  assert.equal(payments.length, 1);

  const ledger = await prisma.vendorLedger.findMany({ where: { tenantId, vendorId, referenceId: payments[0].id } });
  assert.equal(ledger.length, 1);
  assert.equal(String(ledger[0].credit), "250");

  const summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(String(summary.totalPaid), "250");
  assert.equal(String(summary.currentOutstanding), "750");

  const logs = await prisma.auditLog.findMany({ where: { tenantId, userId }, orderBy: { createdAt: "desc" }, take: 10 });
  const actions = logs.map((l) => l.action);
  assert.ok(actions.includes("VENDOR_PAYMENT_CREATED"));
  assert.ok(actions.includes("VENDOR_LEDGER_UPDATED"));

  const ledgerApi = await request.get(`/api/v1/vendor-ledger/${vendorId}?entryType=PAYMENT&page=1&pageSize=20`).set("Authorization", `Bearer ${token}`);
  assert.equal(ledgerApi.status, 200);
  assert.ok(ledgerApi.body.data.rows.length >= 1);
  const paymentRow = ledgerApi.body.data.rows.find((row: { referenceType?: string }) => row.referenceType === "PAYMENT");
  assert.ok(paymentRow);
  assert.equal(paymentRow.paymentMethod, "UPI");
  assert.equal(paymentRow.notes, "first payment");
  assert.equal(paymentRow.paidByUser?.id, userId);
  assert.ok(typeof paymentRow.paidByUser?.fullName === "string");
});

test("integration: transaction rollback when payment insert fails", async () => {
  const { tenantId, userId } = await registerTenant();

  const vendor = await prisma.vendor.create({ data: { tenantId, name: `Rollback Vendor ${Date.now()}` } });
  await ensureVendorSummaryWithOutstanding(tenantId, vendor.id, 500);

  const beforePayments = await prisma.vendorPayment.count({ where: { tenantId, vendorId: vendor.id } });
  const beforeLedger = await prisma.vendorLedger.count({ where: { tenantId, vendorId: vendor.id } });

  await assert.rejects(async () => {
    await prisma.$transaction(async (tx) => {
      await tx.vendorPayment.create({
        data: {
          tenantId,
          vendorId: vendor.id,
          amount: 100,
          paymentMethod: "CASH",
          paymentDate: new Date(),
          paidByUserId: "00000000-0000-0000-0000-000000000000"
        }
      });
      await tx.vendorLedger.create({
        data: {
          tenantId,
          vendorId: vendor.id,
          referenceType: "VENDOR_PAYMENT",
          entryType: "PAYMENT",
          debit: 0,
          credit: 100,
          balanceAfter: 400
        }
      });
    });
  });

  const afterPayments = await prisma.vendorPayment.count({ where: { tenantId, vendorId: vendor.id } });
  const afterLedger = await prisma.vendorLedger.count({ where: { tenantId, vendorId: vendor.id } });
  const summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId: vendor.id } });

  assert.equal(afterPayments, beforePayments);
  assert.equal(afterLedger, beforeLedger);
  assert.equal(String(summary.currentOutstanding), "500");
  assert.equal(userId.length > 0, true);
});

test("integration: concurrent payments keep summary consistent", async () => {
  const { request, token, tenantId } = await registerTenant();
  const created = await createVendor(token, { name: `Concurrent Vendor ${Date.now()}` });
  assert.equal(created.status, 201);
  const vendorId = created.body.data.id as string;

  await ensureVendorSummaryWithOutstanding(tenantId, vendorId, 1000);

  const payments = Array.from({ length: 5 }).map((_, idx) =>
    request.post("/api/v1/vendor-payments").set("Authorization", `Bearer ${token}`).send({
      vendorId,
      amount: 100,
      paymentMethod: "CASH",
      paymentDate: new Date(Date.now() + idx * 1000).toISOString(),
      idempotencyKey: `con-${Date.now()}-${idx}`
    })
  );

  const responses = await Promise.all(payments);
  responses.forEach((r) => assert.equal(r.status, 201));

  const summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(String(summary.totalPaid), "500");
  assert.equal(String(summary.currentOutstanding), "500");
});

test("integration: dashboard totals are server-authoritative and aggregated correctly", async () => {
  const { request, token, tenantId } = await registerTenant();

  const createdA = await createVendor(token, { name: `Dash A ${Date.now()}` });
  const createdB = await createVendor(token, { name: `Dash B ${Date.now()}` });
  assert.equal(createdA.status, 201);
  assert.equal(createdB.status, 201);

  const vendorA = createdA.body.data.id as string;
  const vendorB = createdB.body.data.id as string;

  const summaryA = await prisma.vendorAccountSummary.findFirst({ where: { tenantId, vendorId: vendorA } });
  if (summaryA) {
    await prisma.vendorAccountSummary.update({
      where: { id: summaryA.id },
      data: { totalPurchase: 1000, totalPaid: 250, currentOutstanding: 750 }
    });
  } else {
    await prisma.vendorAccountSummary.create({
      data: { tenantId, vendorId: vendorA, totalPurchase: 1000, totalPaid: 250, currentOutstanding: 750 }
    });
  }

  const summaryB = await prisma.vendorAccountSummary.findFirst({ where: { tenantId, vendorId: vendorB } });
  if (summaryB) {
    await prisma.vendorAccountSummary.update({
      where: { id: summaryB.id },
      data: { totalPurchase: 600, totalPaid: 600, currentOutstanding: 0 }
    });
  } else {
    await prisma.vendorAccountSummary.create({
      data: { tenantId, vendorId: vendorB, totalPurchase: 600, totalPaid: 600, currentOutstanding: 0 }
    });
  }

  const dashboard = await request.get("/api/v1/vendor-summary/dashboard").set("Authorization", `Bearer ${token}`);
  assert.equal(dashboard.status, 200);
  assert.equal(String(dashboard.body.data.totalPurchase), "1600");
  assert.equal(String(dashboard.body.data.totalPaid), "850");
  assert.equal(String(dashboard.body.data.totalOutstanding), "750");
  assert.equal(dashboard.body.data.outstandingVendors, 1);
});

test("integration: list vendor payments supports vendor-scoped filtering", async () => {
  const { request, token, tenantId } = await registerTenant();
  const createdA = await createVendor(token, { name: `Pay Filter A ${Date.now()}` });
  const createdB = await createVendor(token, { name: `Pay Filter B ${Date.now()}` });
  assert.equal(createdA.status, 201);
  assert.equal(createdB.status, 201);
  const vendorA = createdA.body.data.id as string;
  const vendorB = createdB.body.data.id as string;

  await ensureVendorSummaryWithOutstanding(tenantId, vendorA, 1000);
  await ensureVendorSummaryWithOutstanding(tenantId, vendorB, 1000);

  const payA = await request.post("/api/v1/vendor-payments").set("Authorization", `Bearer ${token}`).send({
    vendorId: vendorA,
    amount: 100,
    paymentMethod: "CASH",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `vf-a-${Date.now()}`
  });
  const payB = await request.post("/api/v1/vendor-payments").set("Authorization", `Bearer ${token}`).send({
    vendorId: vendorB,
    amount: 100,
    paymentMethod: "UPI",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `vf-b-${Date.now()}`
  });
  assert.equal(payA.status, 201);
  assert.equal(payB.status, 201);

  const filtered = await request.get(`/api/v1/vendor-payments?vendorId=${vendorA}&page=1&pageSize=50`).set("Authorization", `Bearer ${token}`);
  assert.equal(filtered.status, 200);
  assert.ok(filtered.body.data.length >= 1);
  assert.ok(filtered.body.data.every((row: { vendorId: string }) => row.vendorId === vendorA));
});

test("integration: adjustment creates immutable ledger entry and updates summary", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const created = await createVendor(token, { name: `Adj Vendor ${Date.now()}` });
  assert.equal(created.status, 201);
  const vendorId = created.body.data.id as string;

  await ensureVendorSummaryWithOutstanding(tenantId, vendorId, 500);

  const debitResp = await request.post("/api/v1/vendor-ledger/adjustments").set("Authorization", `Bearer ${token}`).send({
    vendorId,
    direction: "DEBIT",
    amount: 100,
    adjustmentDate: new Date().toISOString(),
    notes: "rate correction",
    idempotencyKey: `adj-debit-${Date.now()}`
  });
  assert.equal(debitResp.status, 201);
  assert.equal(debitResp.body.data.entryType, "ADJUSTMENT");
  assert.equal(debitResp.body.data.referenceType, "ADJUSTMENT");

  const creditResp = await request.post("/api/v1/vendor-ledger/adjustments").set("Authorization", `Bearer ${token}`).send({
    vendorId,
    direction: "CREDIT",
    amount: 50,
    adjustmentDate: new Date().toISOString(),
    notes: "credit note",
    idempotencyKey: `adj-credit-${Date.now()}`
  });
  assert.equal(creditResp.status, 201);

  const summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(String(summary.currentOutstanding), "550");
  assert.equal(String(summary.totalPaid), "50");

  const adjustmentRows = await prisma.vendorLedger.findMany({ where: { tenantId, vendorId, entryType: "ADJUSTMENT" }, orderBy: { createdAt: "desc" } });
  assert.ok(adjustmentRows.length >= 2);
  assert.equal(String(adjustmentRows[0].credit), "50");
  assert.equal(String(adjustmentRows[1].debit), "100");

  const logs = await prisma.auditLog.findMany({ where: { tenantId, userId, action: "VENDOR_LEDGER_UPDATED", entityId: vendorId } });
  assert.ok(logs.length >= 2);
});

test("integration: ledger endpoint supports filters and pagination", async () => {
  const { request, token, tenantId } = await registerTenant();
  const created = await createVendor(token, { name: `Ledger Filter Vendor ${Date.now()}` });
  assert.equal(created.status, 201);
  const vendorId = created.body.data.id as string;
  await ensureVendorSummaryWithOutstanding(tenantId, vendorId, 1000);

  const now = Date.now();
  for (let idx = 0; idx < 3; idx += 1) {
    const response = await request.post("/api/v1/vendor-ledger/adjustments").set("Authorization", `Bearer ${token}`).send({
      vendorId,
      direction: idx % 2 === 0 ? "DEBIT" : "CREDIT",
      amount: 25 + idx,
      adjustmentDate: new Date(now - idx * 86_400_000).toISOString(),
      idempotencyKey: `adj-filter-${Date.now()}-${idx}`
    });
    assert.equal(response.status, 201);
  }

  const page1 = await request.get(`/api/v1/vendor-ledger/${vendorId}?entryType=ADJUSTMENT&page=1&pageSize=2`).set("Authorization", `Bearer ${token}`);
  assert.equal(page1.status, 200);
  assert.equal(page1.body.data.page, 1);
  assert.equal(page1.body.data.pageSize, 2);
  assert.equal(page1.body.data.rows.length, 2);
  assert.ok(page1.body.data.total >= 3);
  assert.ok(page1.body.data.rows.every((row: { entryType: string }) => row.entryType === "ADJUSTMENT"));

  const page2 = await request.get(`/api/v1/vendor-ledger/${vendorId}?entryType=ADJUSTMENT&page=2&pageSize=2`).set("Authorization", `Bearer ${token}`);
  assert.equal(page2.status, 200);
  assert.ok(page2.body.data.rows.length >= 1);

  const from = new Date(now - 86_400_000).toISOString();
  const to = new Date(now + 86_400_000).toISOString();
  const rangeFiltered = await request
    .get(`/api/v1/vendor-ledger/${vendorId}?entryType=ADJUSTMENT&dateFrom=${encodeURIComponent(from)}&dateTo=${encodeURIComponent(to)}&page=1&pageSize=20`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(rangeFiltered.status, 200);
  assert.ok(rangeFiltered.body.data.rows.length >= 1);
});
