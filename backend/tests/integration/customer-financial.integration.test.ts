import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";

const registerTenant = async () => {
  const request = supertest(app);
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const response = await request.post("/api/v1/auth/register").send({
    businessName: `Customer Test Biz ${Date.now()}`,
    ownerName: "Customer Test Owner",
    mobile,
    password: "Password@123"
  });

  if (response.status !== 201) throw new Error(`register failed: ${response.status}`);
  return {
    request,
    token: response.body.data.accessToken as string,
    tenantId: response.body.data.tenant.id as string
  };
};

test("integration: customer payment writes immutable ledger, updates summary, and supports idempotency", async () => {
  const { request, token, tenantId } = await registerTenant();

  const createdCustomer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Customer ${Date.now()}` });
  assert.equal(createdCustomer.status, 201);
  const customerId = createdCustomer.body.data.id as string;

  await request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
    customerId,
    totalAmount: 1200,
    receivedAmount: 200,
    paymentMethod: "UPI",
    saleDate: new Date().toISOString(),
    idempotencyKey: `sale-${Date.now()}`
  });

  const key = `cust-pay-${Date.now()}`;
  const payload = { customerId, amount: 250, paymentMethod: "CASH", paymentDate: new Date().toISOString(), idempotencyKey: key };

  const p1 = await request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send(payload);
  const p2 = await request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send(payload);

  assert.equal(p1.status, 201);
  assert.equal(p2.status, 200);

  const payments = await prisma.customerPayment.findMany({ where: { tenantId, customerId, idempotencyKey: key } });
  assert.equal(payments.length, 1);

  const paymentLedger = await prisma.customerLedger.findMany({ where: { tenantId, customerId, referenceId: payments[0].id, referenceType: "PAYMENT" } });
  assert.equal(paymentLedger.length, 1);

  const summary = await prisma.customerAccountSummary.findFirstOrThrow({ where: { tenantId, customerId } });
  assert.equal(String(summary.totalSales), "1200");
  assert.equal(String(summary.totalReceived), "450");
  assert.equal(String(summary.currentOutstanding), "750");
});

test("integration: customer ledger filters and dashboard are deterministic", async () => {
  const { request, token } = await registerTenant();

  const createdCustomer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Ledger Customer ${Date.now()}` });
  assert.equal(createdCustomer.status, 201);
  const customerId = createdCustomer.body.data.id as string;

  for (let idx = 0; idx < 3; idx += 1) {
    const response = await request.post("/api/v1/customer-ledger/adjustments").set("Authorization", `Bearer ${token}`).send({
      customerId,
      direction: idx % 2 === 0 ? "DEBIT" : "CREDIT",
      amount: 50 + idx,
      adjustmentDate: new Date(Date.now() + idx * 1000).toISOString(),
      idempotencyKey: `cust-adj-${Date.now()}-${idx}`
    });
    assert.equal(response.status, 201);
  }

  const ledger = await request.get(`/api/v1/customer-ledger/${customerId}?entryType=ADJUSTMENT&page=1&pageSize=2`).set("Authorization", `Bearer ${token}`);
  assert.equal(ledger.status, 200);
  assert.equal(ledger.body.data.rows.length, 2);

  const dashboard = await request.get("/api/v1/customer-summary/dashboard").set("Authorization", `Bearer ${token}`);
  assert.equal(dashboard.status, 200);
  assert.ok(Number(dashboard.body.data.totalOutstanding) >= 0);
});

test("integration: customer sale idempotency is concurrency-safe and creates a single sale ledger", async () => {
  const { request, token, tenantId } = await registerTenant();

  const createdCustomer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Concurrent Sale ${Date.now()}` });
  assert.equal(createdCustomer.status, 201);
  const customerId = createdCustomer.body.data.id as string;

  const idemKey = `sale-race-${Date.now()}`;
  const payload = {
    customerId,
    totalAmount: 500,
    receivedAmount: 100,
    paymentMethod: "CASH",
    saleDate: new Date().toISOString(),
    idempotencyKey: idemKey
  };

  const [r1, r2] = await Promise.all([
    request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send(payload),
    request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send(payload)
  ]);

  assert.ok([200, 201].includes(r1.status));
  assert.ok([200, 201].includes(r2.status));

  const saleLedgerRows = await prisma.customerLedger.findMany({
    where: { tenantId, customerId, referenceType: "SALE", notes: { startsWith: `[sale_idem:${idemKey}]` } }
  });
  assert.equal(saleLedgerRows.length, 1);
});

test("integration: customer ledger detail and search filters are tenant-safe and deterministic", async () => {
  const { request, token } = await registerTenant();
  const createdCustomer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Ledger Search ${Date.now()}` });
  const customerId = createdCustomer.body.data.id as string;

  const adjust = await request.post("/api/v1/customer-ledger/adjustments").set("Authorization", `Bearer ${token}`).send({
    customerId,
    direction: "DEBIT",
    amount: 99,
    adjustmentDate: new Date().toISOString(),
    notes: "manual correction",
    idempotencyKey: `adj-${Date.now()}`
  });
  assert.equal(adjust.status, 201);

  const list = await request
    .get(`/api/v1/customer-ledger/${customerId}?search=manual&page=1&pageSize=20`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.data.rows.length, 1);
  const ledgerId = list.body.data.rows[0].id as string;

  const detail = await request.get(`/api/v1/customer-ledger/${customerId}/${ledgerId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.id, ledgerId);
  assert.ok(detail.body.data.actor?.id);
});

test("integration: outstanding filters support search, location, range, overdue and pagination metadata", async () => {
  const { request, token } = await registerTenant();
  const createdCustomer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({
    name: `Outstanding Filter ${Date.now()}`,
    state: "UP",
    district: "Kanpur",
    mobile: `98${Math.floor(10000000 + Math.random() * 89999999)}`
  });
  assert.equal(createdCustomer.status, 201);
  const customerId = createdCustomer.body.data.id as string;

  const oldDate = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
  const sale = await request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
    customerId,
    totalAmount: 1000,
    receivedAmount: 100,
    paymentMethod: "UPI",
    saleDate: oldDate,
    notes: "overdue sale",
    idempotencyKey: `sale-overdue-${Date.now()}`
  });
  assert.equal(sale.status, 201);

  const list = await request
    .get("/api/v1/customer-summary")
    .query({
      search: "Outstanding Filter",
      state: "UP",
      district: "Kanpur",
      minOutstanding: 800,
      maxOutstanding: 1000,
      overdueOnly: true,
      overdueDays: 30,
      page: 1,
      pageSize: 10
    })
    .set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.equal(typeof list.body.data.total, "number");
  assert.equal(typeof list.body.data.page, "number");
  assert.equal(typeof list.body.data.pageSize, "number");
  assert.ok(Array.isArray(list.body.data.rows));
  assert.ok(list.body.data.rows.length >= 1);

  const dashboard = await request.get("/api/v1/customer-summary/dashboard").set("Authorization", `Bearer ${token}`);
  assert.equal(dashboard.status, 200);
  assert.equal(typeof dashboard.body.data.overdueCustomers, "number");
  assert.ok(dashboard.body.data.agingBuckets);
});

test("integration: customer statement returns deterministic opening/closing balances and pdf export", async () => {
  const { request, token } = await registerTenant();
  const createdCustomer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Statement Customer ${Date.now()}` });
  const customerId = createdCustomer.body.data.id as string;

  const olderDate = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
  const newerDate = new Date().toISOString();

  await request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
    customerId,
    totalAmount: 1000,
    receivedAmount: 0,
    saleDate: olderDate,
    idempotencyKey: `stmt-sale-1-${Date.now()}`
  });
  await request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send({
    customerId,
    amount: 300,
    paymentMethod: "CASH",
    paymentDate: newerDate,
    idempotencyKey: `stmt-pay-1-${Date.now()}`
  });

  const statement = await request
    .get(`/api/v1/customer-statements/${customerId}`)
    .query({ dateFrom: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), page: 1, pageSize: 50 })
    .set("Authorization", `Bearer ${token}`);
  assert.equal(statement.status, 200);
  assert.equal(statement.body.data.statement.openingBalance, 0);
  assert.equal(statement.body.data.statement.closingBalance, 700);

  const pdf = await request.get(`/api/v1/customer-statements/${customerId}/pdf`).set("Authorization", `Bearer ${token}`);
  assert.equal(pdf.status, 200);
  assert.match(pdf.headers["content-type"] as string, /application\/pdf/);
});
