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

async function setupSalesContext(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({ data: { tenantId, name: `Customer Sales Plant ${Date.now()}-${Math.random()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Customer Sales Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 500 } });
  return { plant, brick };
}

async function createSaleRecord(args: {
  request: supertest.SuperTest<supertest.Test>;
  token: string;
  plantId: string;
  customerId: string;
  brickSizeId: string;
  salesDate: string;
  receivedAmount?: number;
  quantity?: number;
  rate?: number;
}) {
  const created = await args.request
    .post("/api/v1/sales")
    .set("Authorization", `Bearer ${args.token}`)
    .send({
      plantId: args.plantId,
      customerId: args.customerId,
      salesDate: args.salesDate,
      idempotencyKey: `customer-receivables-${Date.now()}-${Math.random()}`,
      receivedAmount: args.receivedAmount,
      items: [{ brickSizeId: args.brickSizeId, quantity: args.quantity ?? 5, rate: args.rate ?? 10 }]
    });
  assert.equal(created.status, 201);
  return created.body.data;
}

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
  const { request, token, tenantId } = await registerTenant();
  const user = await prisma.user.findFirstOrThrow({ where: { tenantId }, select: { id: true } });
  const { plant, brick } = await setupSalesContext(tenantId, user.id);
  const createdCustomer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({
    name: `Outstanding Filter ${Date.now()}`,
    state: "UP",
    district: "Kanpur",
    mobile: `98${Math.floor(10000000 + Math.random() * 89999999)}`
  });
  assert.equal(createdCustomer.status, 201);
  const customerId = createdCustomer.body.data.id as string;

  const oldDate = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId,
    salesDate: oldDate,
    receivedAmount: 20,
    items: [{ brickSizeId: brick.id, quantity: 10, rate: 10 }],
    idempotencyKey: `sale-overdue-${Date.now()}`
  });
  assert.equal(sale.status, 201);

  const list = await request
    .get("/api/v1/customer-summary")
    .query({
      search: "Outstanding Filter",
      state: "UP",
      district: "Kanpur",
      minOutstanding: 90,
      maxOutstanding: 120,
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

test("integration: customer receivables filter by sale dates, aggregate totals, sort due by outstanding, paginate, and export pdf", async () => {
  const { request, token, tenantId } = await registerTenant();
  const user = await prisma.user.findFirstOrThrow({ where: { tenantId }, select: { id: true } });
  const { plant, brick } = await setupSalesContext(tenantId, user.id);

  const dueCustomer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({
    name: "Due Customer",
    mobile: `98${Math.floor(10000000 + Math.random() * 89999999)}`,
    district: "Rewa"
  });
  const paidCustomer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({
    name: "Paid Customer",
    mobile: `97${Math.floor(10000000 + Math.random() * 89999999)}`,
    district: "Satna"
  });
  const largerDueCustomer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({
    name: "Larger Due",
    mobile: `96${Math.floor(10000000 + Math.random() * 89999999)}`,
    district: "Sidhi"
  });

  assert.equal(dueCustomer.status, 201);
  assert.equal(paidCustomer.status, 201);
  assert.equal(largerDueCustomer.status, 201);

  await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: dueCustomer.body.data.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-15T10:00:00.000Z",
    receivedAmount: 20,
    quantity: 5,
    rate: 10
  });
  await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: dueCustomer.body.data.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-16T10:00:00.000Z",
    receivedAmount: 0,
    quantity: 5,
    rate: 10
  });
  await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: paidCustomer.body.data.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-18T10:00:00.000Z",
    receivedAmount: 59,
    quantity: 5,
    rate: 10
  });
  await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: largerDueCustomer.body.data.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-19T10:00:00.000Z",
    receivedAmount: 0,
    quantity: 9,
    rate: 10
  });
  const cancelledSale = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: largerDueCustomer.body.data.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-20T10:00:00.000Z",
    receivedAmount: 0,
    quantity: 10,
    rate: 10
  });
  const cancelResponse = await request
    .post(`/api/v1/sales/${cancelledSale.id}/cancel`)
    .set("Authorization", `Bearer ${token}`)
    .send({ idempotencyKey: `customer-receivables-cancel-${Date.now()}` });
  assert.equal(cancelResponse.status, 200);

  const dueList = await request
    .get("/api/v1/customer-summary")
    .query({
      paymentStatus: "DUE",
      salesDateFrom: "2026-06-01T00:00:00.000Z",
      salesDateTo: "2026-06-30T23:59:59.999Z",
      page: 1,
      pageSize: 1
    })
    .set("Authorization", `Bearer ${token}`);
  assert.equal(dueList.status, 200);
  assert.equal(dueList.body.data.total, 2);
  assert.equal(dueList.body.data.summary.totalCustomers, 2);
  assert.equal(Number(dueList.body.data.summary.totalBilling), 224.2);
  assert.equal(Number(dueList.body.data.summary.totalReceived), 20);
  assert.equal(Number(dueList.body.data.summary.totalOutstanding), 204.2);
  assert.equal(dueList.body.data.rows[0].customerName, largerDueCustomer.body.data.name);
  assert.ok(Number(dueList.body.data.rows[0].totalOutstanding) > Number(dueList.body.data.rows[0].totalReceived));

  const duePageTwo = await request
    .get("/api/v1/customer-summary")
    .query({
      paymentStatus: "DUE",
      salesDateFrom: "2026-06-01T00:00:00.000Z",
      salesDateTo: "2026-06-30T23:59:59.999Z",
      page: 2,
      pageSize: 1
    })
    .set("Authorization", `Bearer ${token}`);
  assert.equal(duePageTwo.status, 200);
  assert.equal(duePageTwo.body.data.rows.length, 1);

  const paidList = await request
    .get("/api/v1/customer-summary")
    .query({
      paymentStatus: "PAID",
      salesDateFrom: "2026-06-01T00:00:00.000Z",
      salesDateTo: "2026-06-30T23:59:59.999Z",
      page: 1,
      pageSize: 20
    })
    .set("Authorization", `Bearer ${token}`);
  assert.equal(paidList.status, 200);
  assert.equal(paidList.body.data.total, 1);
  assert.equal(paidList.body.data.rows[0].customerName, paidCustomer.body.data.name);
  assert.equal(Number(paidList.body.data.rows[0].totalOutstanding), 0);

  const pdf = await request
    .get("/api/v1/customer-summary/export/pdf?paymentStatus=DUE&salesDateFrom=2026-06-01T00:00:00.000Z&salesDateTo=2026-06-30T23:59:59.999Z")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(pdf.status, 200);
  assert.match(String(pdf.headers["content-type"]), /application\/pdf/);
  assert.match(String(pdf.headers["content-disposition"]), /brickops-customer-outstanding-due-01-Jun-2026-to-30-Jun-2026\.pdf/);

  const content = Buffer.isBuffer(pdf.body) ? pdf.body.toString("utf8") : String(pdf.text ?? "");
  assert.match(content, /Customer Outstanding Report/);
  assert.match(content, /Total Outstanding/);
  assert.ok(content.includes(largerDueCustomer.body.data.name));
  assert.ok(content.includes(dueCustomer.body.data.name));
  assert.ok(!content.includes(paidCustomer.body.data.name));
  assert.ok(content.indexOf(largerDueCustomer.body.data.name) < content.indexOf(dueCustomer.body.data.name));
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

test("integration: /sales confirm and /customer-ledger/sales keep deterministic customer financial consistency", async () => {
  const { request, token, tenantId } = await registerTenant();
  const user = await prisma.user.findFirstOrThrow({ where: { tenantId }, select: { id: true } });
  const customerRes = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Cross Module ${Date.now()}` });
  const customerId = customerRes.body.data.id as string;
  const plant = await prisma.plant.create({ data: { tenantId, name: `Cross Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId: user.id, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Cross Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 100 } });

  const fromSalesModule = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId,
    salesDate: new Date().toISOString(),
    idempotencyKey: `cross-sales-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 20,
    items: [{ brickSizeId: brick.id, quantity: 10, rate: 10 }]
  });
  assert.equal(fromSalesModule.status, 201);

  const fromLedgerModule = await request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
    customerId,
    totalAmount: 100,
    receivedAmount: 20,
    paymentMethod: "CASH",
    saleDate: new Date().toISOString(),
    idempotencyKey: `cross-ledger-${Date.now()}`
  });
  assert.equal(fromLedgerModule.status, 201);

  const summary = await prisma.customerAccountSummary.findFirstOrThrow({ where: { tenantId, customerId } });
  assert.equal(String(summary.totalSales), "200");
  assert.equal(String(summary.totalReceived), "40");
  assert.equal(String(summary.currentOutstanding), "160");

  const saleLedgerRows = await prisma.customerLedger.findMany({ where: { tenantId, customerId, entryType: "SALE" } });
  const paymentLedgerRows = await prisma.customerLedger.findMany({ where: { tenantId, customerId, entryType: "PAYMENT" } });
  assert.equal(saleLedgerRows.length, 2);
  assert.equal(paymentLedgerRows.length, 2);
});

test("integration: concurrent mixed financial operations remain deterministic and duplicate-safe", async () => {
  const { request, token, tenantId } = await registerTenant();
  const customer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Stress ${Date.now()}` });
  const customerId = customer.body.data.id as string;
  const seed = await request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
    customerId,
    totalAmount: 10,
    receivedAmount: 0,
    saleDate: new Date().toISOString(),
    idempotencyKey: `stress-seed-${Date.now()}`
  });
  assert.equal(seed.status, 201);

  const saleOps = Array.from({ length: 8 }).map((_, idx) =>
    request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
      customerId,
      totalAmount: 100,
      receivedAmount: idx % 2 === 0 ? 25 : 0,
      paymentMethod: "UPI",
      saleDate: new Date().toISOString(),
      idempotencyKey: `stress-sale-${idx}-${Date.now()}`
    })
  );
  const paymentOps = Array.from({ length: 8 }).map((_, idx) =>
    request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send({
      customerId,
      amount: 10,
      paymentMethod: "CASH",
      paymentDate: new Date().toISOString(),
      idempotencyKey: `stress-pay-${idx}-${Date.now()}`
    })
  );
  const replayKey = `stress-replay-${Date.now()}`;
  const replayPair = [
    request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
      customerId,
      totalAmount: 60,
      receivedAmount: 10,
      paymentMethod: "CASH",
      saleDate: new Date().toISOString(),
      idempotencyKey: replayKey
    }),
    request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
      customerId,
      totalAmount: 60,
      receivedAmount: 10,
      paymentMethod: "CASH",
      saleDate: new Date().toISOString(),
      idempotencyKey: replayKey
    })
  ];

  const responses = await Promise.all([...saleOps, ...paymentOps, ...replayPair]);
  for (const response of responses) assert.ok([200, 201].includes(response.status));

  const summary = await prisma.customerAccountSummary.findFirstOrThrow({ where: { tenantId, customerId } });
  const debitCredit = await prisma.customerLedger.aggregate({ where: { tenantId, customerId }, _sum: { debit: true, credit: true } });
  const expectedOutstanding = Number(debitCredit._sum.debit ?? 0) - Number(debitCredit._sum.credit ?? 0);
  assert.equal(Number(summary.currentOutstanding), expectedOutstanding);
  assert.equal(Number(summary.totalSales), Number(debitCredit._sum.debit ?? 0));
  assert.equal(Number(summary.totalReceived), Number(debitCredit._sum.credit ?? 0));
});

test("integration: financial transaction rollback prevents partial ledger/summary writes", async () => {
  const { request, token, tenantId } = await registerTenant();
  const user = await prisma.user.findFirstOrThrow({ where: { tenantId }, select: { id: true } });
  const customer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Rollback Fin ${Date.now()}` });
  const customerId = customer.body.data.id as string;
  const idemKey = `rollback-fin-${Date.now()}`;
  await prisma.customerPayment.create({
    data: {
      tenantId,
      customerId,
      paymentMethod: "CASH",
      amount: 1,
      paymentDate: new Date(),
      receivedByUserId: user.id,
      idempotencyKey: `${idemKey}:pay`
    }
  });

  const beforeSummary = await prisma.customerAccountSummary.findFirst({ where: { tenantId, customerId } });
  const beforeLedgerCount = await prisma.customerLedger.count({ where: { tenantId, customerId } });

  const failed = await request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
    customerId,
    totalAmount: 100,
    receivedAmount: 10,
    paymentMethod: "CASH",
    saleDate: new Date().toISOString(),
    idempotencyKey: idemKey
  });
  assert.ok(failed.status >= 400);

  const afterSummary = await prisma.customerAccountSummary.findFirst({ where: { tenantId, customerId } });
  const afterLedgerCount = await prisma.customerLedger.count({ where: { tenantId, customerId } });
  assert.equal(afterLedgerCount, beforeLedgerCount);
  assert.equal(Number(afterSummary?.currentOutstanding ?? 0), Number(beforeSummary?.currentOutstanding ?? 0));
  assert.equal(Number(afterSummary?.totalSales ?? 0), Number(beforeSummary?.totalSales ?? 0));
  assert.equal(Number(afterSummary?.totalReceived ?? 0), Number(beforeSummary?.totalReceived ?? 0));
});

test("integration: customer payment allocation, overpayment prevention, and status update", async () => {
  const { request, token, tenantId } = await registerTenant();
  const user = await prisma.user.findFirstOrThrow({ where: { tenantId }, select: { id: true } });
  const { plant, brick } = await setupSalesContext(tenantId, user.id);

  // Create a customer
  const customerRes = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Allocation Customer ${Date.now()}` });
  assert.equal(customerRes.status, 201);
  const customerId = customerRes.body.data.id as string;

  // Create Sale 1: Total 500, Paid 100, Due 400
  const sale1 = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId,
    salesDate: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    idempotencyKey: `alloc-sale-1-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 100,
    transportCharge: 0,
    items: [{ brickSizeId: brick.id, quantity: 50, rate: 10 }]
  });
  assert.equal(sale1.status, 201);
  const sale1Id = sale1.body.data.id;

  // Create Sale 2: Total 300, Paid 0, Due 300
  const sale2 = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId,
    salesDate: new Date().toISOString(),
    idempotencyKey: `alloc-sale-2-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 0,
    transportCharge: 0,
    items: [{ brickSizeId: brick.id, quantity: 30, rate: 10 }]
  });
  assert.equal(sale2.status, 201);
  const sale2Id = sale2.body.data.id;

  // Total Outstanding should be 700 (400 + 300)
  const summaryBefore = await prisma.customerAccountSummary.findFirstOrThrow({ where: { tenantId, customerId } });
  assert.equal(Number(summaryBefore.currentOutstanding), 700);

  // 1. Try to overpay: pay 800 (outstanding is 700)
  const overpayRes = await request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send({
    customerId,
    amount: 800,
    paymentMethod: "UPI",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `alloc-pay-over-${Date.now()}`
  });
  assert.equal(overpayRes.status, 400);
  assert.equal(overpayRes.body.error.code, "CUSTOMER_PAYMENT_OVERPAYMENT");

  // 2. Make a partial payment of 500
  // FIFO: should fully pay Sale 1 (needs 400), and partially pay Sale 2 (takes remaining 100)
  const payRes = await request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send({
    customerId,
    amount: 500,
    paymentMethod: "CASH",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `alloc-pay-partial-${Date.now()}`
  });
  assert.equal(payRes.status, 201);

  // Check Sale 1 (should be fully paid)
  const updatedSale1 = await prisma.sale.findUniqueOrThrow({ where: { id: sale1Id } });
  assert.equal(Number(updatedSale1.paidAmount), 500); // 100 original + 400 allocated
  assert.equal(Number(updatedSale1.dueAmount), 0);
  assert.equal(updatedSale1.paymentStatus, "PAID");

  // Check Sale 2 (should be partially paid)
  const updatedSale2 = await prisma.sale.findUniqueOrThrow({ where: { id: sale2Id } });
  assert.equal(Number(updatedSale2.paidAmount), 100); // 0 original + 100 allocated
  assert.equal(Number(updatedSale2.dueAmount), 200);
  assert.equal(updatedSale2.paymentStatus, "PARTIAL");

  // Customer outstanding should be 200
  const summaryAfterPartial = await prisma.customerAccountSummary.findFirstOrThrow({ where: { tenantId, customerId } });
  assert.equal(Number(summaryAfterPartial.currentOutstanding), 200);

  // 3. Make remaining payment of 200 (fully pays Sale 2)
  const payFinalRes = await request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send({
    customerId,
    amount: 200,
    paymentMethod: "CASH",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `alloc-pay-final-${Date.now()}`
  });
  assert.equal(payFinalRes.status, 201);

  // Check Sale 2 (should be fully paid)
  const finalSale2 = await prisma.sale.findUniqueOrThrow({ where: { id: sale2Id } });
  assert.equal(Number(finalSale2.paidAmount), 300); // 100 + 200 allocated
  assert.equal(Number(finalSale2.dueAmount), 0);
  assert.equal(finalSale2.paymentStatus, "PAID");

  // Customer outstanding should be 0
  const summaryAfterFinal = await prisma.customerAccountSummary.findFirstOrThrow({ where: { tenantId, customerId } });
  assert.equal(Number(summaryAfterFinal.currentOutstanding), 0);
});

