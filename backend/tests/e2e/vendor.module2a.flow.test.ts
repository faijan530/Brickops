import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant, createVendor, ensureVendorSummaryWithOutstanding, randomGstin } from "../helpers/vendor-test.utils";

test("e2e: vendor APIs enforce auth and validation", async () => {
  const { request, token } = await registerTenant();

  const unauth = await request.get("/api/v1/vendors");
  assert.equal(unauth.status, 401);

  const badVendor = await request.post("/api/v1/vendors").set("Authorization", `Bearer ${token}`).send({ name: "A", gstin: "BAD" });
  assert.equal(badVendor.status, 422);

  const valid = await createVendor(token, { name: `Valid Vendor ${Date.now()}`, gstin: randomGstin() });
  assert.equal(valid.status, 201);

  const badPayment = await request.post("/api/v1/vendor-payments").set("Authorization", `Bearer ${token}`).send({
    vendorId: valid.body.data.id,
    amount: -1,
    paymentMethod: "CASH",
    paymentDate: new Date().toISOString()
  });
  assert.equal(badPayment.status, 422);
});

test("e2e: tenant isolation across vendor, ledger, payments, summary", async () => {
  const a = await registerTenant();
  const b = await registerTenant();

  const created = await createVendor(a.token, { name: `Tenant A Vendor ${Date.now()}` });
  assert.equal(created.status, 201);
  const vendorId = created.body.data.id as string;

  const getByIdFromB = await b.request.get(`/api/v1/vendors/${vendorId}`).set("Authorization", `Bearer ${b.token}`);
  assert.equal(getByIdFromB.status, 404);

  const payFromB = await b.request.post("/api/v1/vendor-payments").set("Authorization", `Bearer ${b.token}`).send({
    vendorId,
    amount: 100,
    paymentMethod: "CASH",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `tenant-b-${Date.now()}`
  });
  assert.equal(payFromB.status, 404);

  const ledgerFromB = await b.request.get(`/api/v1/vendor-ledger/${vendorId}`).set("Authorization", `Bearer ${b.token}`);
  assert.equal(ledgerFromB.status, 404);

  const summaryFromB = await b.request.get(`/api/v1/vendor-summary/${vendorId}`).set("Authorization", `Bearer ${b.token}`);
  assert.equal(summaryFromB.status, 404);
});

test("e2e: RBAC denies vendor create/payment for non-manager roles", async () => {
  const { request, tenantId, userId, mobile } = await registerTenant();

  const restrictedRole = await prisma.role.create({
    data: {
      tenantId,
      name: `Restricted-${Date.now()}`,
      permissions: {}
    }
  });

  await prisma.user.update({ where: { id: userId }, data: { roleId: restrictedRole.id } });
  const relogin = await request.post("/api/v1/auth/login").send({ identifier: mobile, password: "Password@123" });
  assert.equal(relogin.status, 200);
  const restrictedToken = relogin.body.data.accessToken as string;

  const createAttempt = await request.post("/api/v1/vendors").set("Authorization", `Bearer ${restrictedToken}`).send({ name: `Denied Vendor ${Date.now()}` });
  assert.equal(createAttempt.status, 403);

  const payAttempt = await request.post("/api/v1/vendor-payments").set("Authorization", `Bearer ${restrictedToken}`).send({
    vendorId: "00000000-0000-0000-0000-000000000001",
    amount: 10,
    paymentMethod: "CASH",
    paymentDate: new Date().toISOString()
  });
  assert.equal(payAttempt.status, 403);
});

test("e2e: payment flow updates summary and appears in dashboard endpoints", async () => {
  const { request, token, tenantId } = await registerTenant();
  const created = await createVendor(token, { name: `Dash Vendor ${Date.now()}` });
  assert.equal(created.status, 201);
  const vendorId = created.body.data.id as string;

  await ensureVendorSummaryWithOutstanding(tenantId, vendorId, 600);

  const payment = await request.post("/api/v1/vendor-payments").set("Authorization", `Bearer ${token}`).send({
    vendorId,
    amount: 200,
    paymentMethod: "UPI",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `dash-${Date.now()}`
  });
  assert.equal(payment.status, 201);

  const ledger = await request.get(`/api/v1/vendor-ledger/${vendorId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(ledger.status, 200);
  assert.ok(ledger.body.data.rows.length >= 1);
  assert.equal(ledger.body.data.rows[0].entryType, "PAYMENT");

  const summary = await request.get(`/api/v1/vendor-summary/${vendorId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(summary.status, 200);
  assert.equal(String(summary.body.data.currentOutstanding), "400");

  const outstandingList = await request.get("/api/v1/vendor-summary?pageSize=100").set("Authorization", `Bearer ${token}`);
  assert.equal(outstandingList.status, 200);
  assert.ok(outstandingList.body.data.some((row: { vendorId: string }) => row.vendorId === vendorId));

  const dashboard = await request.get("/api/v1/vendor-summary/dashboard").set("Authorization", `Bearer ${token}`);
  assert.equal(dashboard.status, 200);
  assert.ok(Array.isArray(dashboard.body.data.latestPayments));
});

test("e2e: adjustment entry is created and visible in vendor ledger", async () => {
  const { request, token, tenantId } = await registerTenant();
  const created = await createVendor(token, { name: `Adj E2E Vendor ${Date.now()}` });
  assert.equal(created.status, 201);
  const vendorId = created.body.data.id as string;

  await ensureVendorSummaryWithOutstanding(tenantId, vendorId, 300);

  const adjust = await request.post("/api/v1/vendor-ledger/adjustments").set("Authorization", `Bearer ${token}`).send({
    vendorId,
    direction: "DEBIT",
    amount: 75,
    adjustmentDate: new Date().toISOString(),
    notes: "manual debit adjustment",
    idempotencyKey: `e2e-adjust-${Date.now()}`
  });
  assert.equal(adjust.status, 201);
  assert.equal(adjust.body.data.entryType, "ADJUSTMENT");

  const ledger = await request
    .get(`/api/v1/vendor-ledger/${vendorId}?entryType=ADJUSTMENT&page=1&pageSize=20`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(ledger.status, 200);
  assert.ok(ledger.body.data.rows.length >= 1);
  assert.equal(ledger.body.data.rows[0].entryType, "ADJUSTMENT");
});
