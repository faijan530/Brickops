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

async function setupSalesContext(tenantId: string, userId: string, request?: any, token?: string) {
  const plant = await prisma.plant.create({ data: { tenantId, name: `Customer Sales Plant ${Date.now()}-${Math.random()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Customer Sales Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 500 } });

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

  return { plant, brick, cashierId };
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
  cashierId?: string;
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
      items: [{ brickSizeId: args.brickSizeId, quantity: args.quantity ?? 5, rate: args.rate ?? 10 }],
      ...(args.receivedAmount && args.receivedAmount > 0 ? { paymentMethod: "CASH", cashierId: args.cashierId } : {})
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
    receivedAmount: 0,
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
  const { plant, brick, cashierId } = await setupSalesContext(tenantId, user.id, request, token);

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
    rate: 10,
    cashierId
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
    rate: 10,
    cashierId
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
  assert.equal(Number(dueList.body.data.summary.totalReceived), 40);
  assert.equal(Number(dueList.body.data.summary.totalOutstanding), 184.2);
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

  const cashierRes = await request.post("/api/v1/cashiers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      userId: user.id,
      plantId: plant.id,
      openingBalance: 5000,
      isActive: true
    });
  assert.equal(cashierRes.status, 201);
  const cashierId = cashierRes.body.data.id;

  const fromSalesModule = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId,
    salesDate: new Date().toISOString(),
    idempotencyKey: `cross-sales-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 20,
    paymentMethod: "CASH",
    cashierId,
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
  for (const response of responses) assert.ok([200, 201, 409].includes(response.status));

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
  const { plant, brick, cashierId } = await setupSalesContext(tenantId, user.id, request, token);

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
    paymentMethod: "CASH",
    cashierId,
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

  // 1. Overpayment creates advance: pay 800 (outstanding is 700)
  const overpayRes = await request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send({
    customerId,
    amount: 800,
    paymentMethod: "UPI",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `alloc-pay-over-${Date.now()}`
  });
  assert.equal(overpayRes.status, 201);
  assert.equal(Number(overpayRes.body.data.appliedToOutstanding), 700);
  assert.equal(Number(overpayRes.body.data.advanceCreated), 100);

  // 2. Partial payment FIFO test on a separate customer
  const customer2Res = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Partial Customer ${Date.now()}` });
  assert.equal(customer2Res.status, 201);
  const customerId2 = customer2Res.body.data.id as string;

  const c2Sale1 = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customerId2,
    salesDate: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    idempotencyKey: `alloc-c2-sale-1-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 0,
    transportCharge: 0,
    items: [{ brickSizeId: brick.id, quantity: 40, rate: 10 }]
  });
  const c2Sale1Id = c2Sale1.body.data.id;

  const c2Sale2 = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customerId2,
    salesDate: new Date().toISOString(),
    idempotencyKey: `alloc-c2-sale-2-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 0,
    transportCharge: 0,
    items: [{ brickSizeId: brick.id, quantity: 30, rate: 10 }]
  });
  const c2Sale2Id = c2Sale2.body.data.id;

  // Make a partial payment of 500 (fully pays Sale 1 of 400, partially pays Sale 2 with remaining 100)
  const payRes = await request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send({
    customerId: customerId2,
    amount: 500,
    paymentMethod: "CASH",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `alloc-pay-partial-${Date.now()}`
  });
  assert.equal(payRes.status, 201);

  // Check Sale 1 (should be fully paid 400)
  const updatedSale1 = await prisma.sale.findUniqueOrThrow({ where: { id: c2Sale1Id } });
  assert.equal(Number(updatedSale1.paidAmount), 400);
  assert.equal(Number(updatedSale1.dueAmount), 0);
  assert.equal(updatedSale1.paymentStatus, "PAID");

  // Check Sale 2 (should be partially paid 100)
  const updatedSale2 = await prisma.sale.findUniqueOrThrow({ where: { id: c2Sale2Id } });
  assert.equal(Number(updatedSale2.paidAmount), 100);
  assert.equal(Number(updatedSale2.dueAmount), 200);
  assert.equal(updatedSale2.paymentStatus, "PARTIAL");

  // Customer outstanding should be 200
  const summaryAfterPartial = await prisma.customerAccountSummary.findFirstOrThrow({ where: { tenantId, customerId: customerId2 } });
  assert.equal(Number(summaryAfterPartial.currentOutstanding), 200);

  // Make remaining payment of 200 (fully pays Sale 2)
  const payFinalRes = await request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send({
    customerId: customerId2,
    amount: 200,
    paymentMethod: "CASH",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `alloc-pay-final-${Date.now()}`
  });
  assert.equal(payFinalRes.status, 201);

  // Check Sale 2 (should be fully paid 300)
  const finalSale2 = await prisma.sale.findUniqueOrThrow({ where: { id: c2Sale2Id } });
  assert.equal(Number(finalSale2.paidAmount), 300);
  assert.equal(Number(finalSale2.dueAmount), 0);
  assert.equal(finalSale2.paymentStatus, "PAID");

  // Customer outstanding should be 0
  const summaryAfterFinal = await prisma.customerAccountSummary.findFirstOrThrow({ where: { tenantId, customerId: customerId2 } });
  assert.equal(Number(summaryAfterFinal.currentOutstanding), 0);
});

test("integration: customer payment reversal updates payment status, invoice balances, dashboard, reports, and preserves history", async () => {
  const { request, token, tenantId } = await registerTenant();
  const user = await prisma.user.findFirstOrThrow({ where: { tenantId }, select: { id: true } });
  const { plant, brick, cashierId } = await setupSalesContext(tenantId, user.id, request, token);

  const customerRes = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Reversal Customer ${Date.now()}` });
  assert.equal(customerRes.status, 201);
  const customerId = customerRes.body.data.id as string;

  const sale1 = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId,
    salesDate: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    idempotencyKey: `reverse-sale-1-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 100,
    paymentMethod: "CASH",
    cashierId,
    items: [{ brickSizeId: brick.id, quantity: 50, rate: 10 }]
  });
  assert.equal(sale1.status, 201);

  const sale2 = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId,
    salesDate: new Date().toISOString(),
    idempotencyKey: `reverse-sale-2-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 0,
    items: [{ brickSizeId: brick.id, quantity: 30, rate: 10 }]
  });
  assert.equal(sale2.status, 201);

  const paymentRes = await request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send({
    customerId,
    amount: 500,
    paymentMethod: "UPI",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `reverse-pay-${Date.now()}`
  });
  assert.equal(paymentRes.status, 201);
  const paymentId = paymentRes.body.data.id as string;

  const allocationsBefore = await prisma.customerPaymentAllocation.findMany({ where: { tenantId, paymentId } });
  assert.equal(allocationsBefore.length, 2);

  const reverseRes = await request
    .post(`/api/v1/customer-payments/${paymentId}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ customerId, reason: "Incorrect payment entry" });
  assert.equal(reverseRes.status, 200);
  assert.equal(reverseRes.body.data.payment.status, "REVERSED");

  const reversedPayment = await prisma.customerPayment.findUniqueOrThrow({ where: { id: paymentId } });
  assert.equal(reversedPayment.status, "REVERSED");
  assert.equal(reversedPayment.reversalReason, "Incorrect payment entry");
  assert.ok(reversedPayment.reversedAt);
  assert.equal(reversedPayment.reversedByUserId, user.id);

  const saleAfter1 = await prisma.sale.findUniqueOrThrow({ where: { id: sale1.body.data.id } });
  assert.equal(Number(saleAfter1.paidAmount), 100);
  assert.equal(Number(saleAfter1.dueAmount), 400);
  assert.equal(saleAfter1.paymentStatus, "PARTIAL");

  const saleAfter2 = await prisma.sale.findUniqueOrThrow({ where: { id: sale2.body.data.id } });
  assert.equal(Number(saleAfter2.paidAmount), 0);
  assert.equal(Number(saleAfter2.dueAmount), 300);
  assert.equal(saleAfter2.paymentStatus, "DUE");

  const invoice1 = await prisma.invoiceSnapshot.findUniqueOrThrow({ where: { saleId: sale1.body.data.id } });
  const invoice2 = await prisma.invoiceSnapshot.findUniqueOrThrow({ where: { saleId: sale2.body.data.id } });
  assert.equal(Number(invoice1.paidAmount), 100);
  assert.equal(Number(invoice1.dueAmount), 400);
  assert.equal(Number(invoice2.paidAmount), 0);
  assert.equal(Number(invoice2.dueAmount), 300);

  const summary = await prisma.customerAccountSummary.findFirstOrThrow({ where: { tenantId, customerId } });
  assert.equal(Number(summary.totalReceived), 100);
  assert.equal(Number(summary.currentOutstanding), 700);

  const dashboard = await request.get("/api/v1/customer-summary/dashboard").set("Authorization", `Bearer ${token}`);
  assert.equal(dashboard.status, 200);
  assert.equal(Number(dashboard.body.data.totalReceived), 100);
  assert.ok(Array.isArray(dashboard.body.data.latestPayments));
  assert.ok(!dashboard.body.data.latestPayments.some((row: { id: string }) => row.id === paymentId));

  const reportPlan = await prisma.saasPlan.findUnique({ where: { code: "PRO" }, select: { id: true } });
  if (!reportPlan) throw new Error("PRO plan seed is required for report integration tests");
  await prisma.tenantSubscription.update({ where: { tenantId }, data: { planId: reportPlan.id } });

  const report = await request.get("/api/v1/reports/financial").set("Authorization", `Bearer ${token}`);
  assert.equal(report.status, 200);
  assert.equal(Number(report.body.data.paymentCollected), 100);
  assert.equal(Number(report.body.data.customerOutstanding), 700);

  const paymentHistory = await request.get(`/api/v1/customer-payments?customerId=${customerId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(paymentHistory.status, 200);
  const reversedHistoryRow = paymentHistory.body.data.rows.find((row: { id: string }) => row.id === paymentId);
  assert.equal(reversedHistoryRow.status, "REVERSED");

  const statement = await request.get(`/api/v1/customer-statements/${customerId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(statement.status, 200);
  assert.ok(statement.body.data.ledger.rows.some((row: { referenceId?: string; notes?: string }) => row.referenceId === paymentId && String(row.notes ?? "").includes("Payment reversal")));
});

test("integration: customer payment reversal enforces reason, customer scope, duplicate protection, and plant scope", async () => {
  const { request, token, tenantId } = await registerTenant();
  const user = await prisma.user.findFirstOrThrow({ where: { tenantId }, select: { id: true } });
  const { plant, brick } = await setupSalesContext(tenantId, user.id);

  const customerA = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Reverse A ${Date.now()}` });
  const customerB = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Reverse B ${Date.now()}` });
  assert.equal(customerA.status, 201);
  assert.equal(customerB.status, 201);

  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customerA.body.data.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `reverse-guard-sale-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 0,
    items: [{ brickSizeId: brick.id, quantity: 10, rate: 10 }]
  });
  assert.equal(sale.status, 201);

  const payment = await request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send({
    customerId: customerA.body.data.id,
    amount: 50,
    paymentMethod: "CASH",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `reverse-guard-pay-${Date.now()}`
  });
  assert.equal(payment.status, 201);
  const paymentId = payment.body.data.id as string;

  const missingReason = await request
    .post(`/api/v1/customer-payments/${paymentId}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ customerId: customerA.body.data.id, reason: "" });
  assert.equal(missingReason.status, 422);

  const wrongCustomer = await request
    .post(`/api/v1/customer-payments/${paymentId}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ customerId: customerB.body.data.id, reason: "Wrong customer attempt" });
  assert.equal(wrongCustomer.status, 404);

  const firstReverse = await request
    .post(`/api/v1/customer-payments/${paymentId}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ customerId: customerA.body.data.id, reason: "Duplicate protection check" });
  assert.equal(firstReverse.status, 200);

  const secondReverse = await request
    .post(`/api/v1/customer-payments/${paymentId}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ customerId: customerA.body.data.id, reason: "Duplicate protection check" });
  assert.equal(secondReverse.status, 409);

  const reversalLedgerRows = await prisma.customerLedger.findMany({
    where: {
      tenantId,
      customerId: customerA.body.data.id,
      referenceId: paymentId,
      referenceType: "PAYMENT",
      entryType: "ADJUSTMENT",
      notes: { contains: "Payment reversal" }
    }
  });
  assert.equal(reversalLedgerRows.length, 1);

  const guardedCustomer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Reverse Plant ${Date.now()}` });
  assert.equal(guardedCustomer.status, 201);

  const fallbackPlant = await prisma.plant.create({
    data: { tenantId, name: `Fallback Plant ${Date.now()}`, address: "B", state: "MP", district: "Satna", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId: user.id, plantId: fallbackPlant.id, isActive: false } });

  const guardedSale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: guardedCustomer.body.data.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `reverse-plant-sale-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 0,
    items: [{ brickSizeId: brick.id, quantity: 10, rate: 10 }]
  });
  assert.equal(guardedSale.status, 201);

  const guardedPayment = await request.post("/api/v1/customer-payments").set("Authorization", `Bearer ${token}`).send({
    customerId: guardedCustomer.body.data.id,
    amount: 40,
    paymentMethod: "UPI",
    paymentDate: new Date().toISOString(),
    idempotencyKey: `reverse-plant-pay-${Date.now()}`
  });
  assert.equal(guardedPayment.status, 201);

  await prisma.userPlant.deleteMany({ where: { tenantId, userId: user.id, plantId: plant.id } });

  const forbiddenReverse = await request
    .post(`/api/v1/customer-payments/${guardedPayment.body.data.id}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ customerId: guardedCustomer.body.data.id, reason: "Should fail due to plant scope" });
  assert.equal(forbiddenReverse.status, 403);
});
