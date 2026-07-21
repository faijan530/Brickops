import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function setupSalesContext(tenantId: string, userId: string, request?: any, token?: string) {
  const plant = await prisma.plant.create({ data: { tenantId, name: `Sales Plant ${Date.now()}-${Math.random()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Sales Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const customer = await prisma.customer.create({ data: { tenantId, name: `Sales Customer ${Date.now()}`, status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 100 } });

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

  return { plant, brick, customer, cashierId };
}

async function createSaleRecord(args: {
  request: any;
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
      idempotencyKey: `sale-filter-${Date.now()}-${Math.random()}`,
      receivedAmount: args.receivedAmount,
      items: [{ brickSizeId: args.brickSizeId, quantity: args.quantity ?? 5, rate: args.rate ?? 10 }],
      ...(args.receivedAmount && args.receivedAmount > 0 ? { paymentMethod: "CASH", cashierId: args.cashierId } : {})
    });
  assert.equal(created.status, 201);
  return created.body.data;
}

test("integration: sales list supports search and pagination", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);

  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-search-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 5, rate: 10 }]
  });
  assert.equal(sale.status, 201);

  const list = await request.get(`/api/v1/sales?search=${encodeURIComponent(customer.name)}&page=1&pageSize=10`).set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.data.page, 1);
  assert.ok(Array.isArray(list.body.data.rows));
});

test("integration: sales list filters by customer search only, invoice search, and excludes cancelled by default", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);
  const otherCustomer = await prisma.customer.create({ data: { tenantId, name: `Other Customer ${Date.now()}`, status: "ACTIVE" } });

  const visible = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: new Date("2026-06-20T10:00:00.000Z").toISOString()
  });
  const cancelled = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: new Date("2026-06-19T10:00:00.000Z").toISOString()
  });
  const other = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: otherCustomer.id,
    brickSizeId: brick.id,
    salesDate: new Date("2026-06-18T10:00:00.000Z").toISOString()
  });
  const cancelledResponse = await request
    .post(`/api/v1/sales/${cancelled.id}/cancel`)
    .set("Authorization", `Bearer ${token}`)
    .send({ idempotencyKey: `cancel-filter-${Date.now()}` });
  assert.equal(cancelledResponse.status, 200);

  const customerFiltered = await request
    .get(`/api/v1/sales?search=${encodeURIComponent(customer.name)}&page=1&pageSize=20`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(customerFiltered.status, 200);
  assert.equal(customerFiltered.body.data.rows.length, 1);
  assert.equal(customerFiltered.body.data.rows[0].id, visible.id);

  const invoiceFiltered = await request
    .get(`/api/v1/sales?invoiceNumber=${encodeURIComponent(other.invoiceNumber)}&page=1&pageSize=20`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(invoiceFiltered.status, 200);
  assert.equal(invoiceFiltered.body.data.rows.length, 1);
  assert.equal(invoiceFiltered.body.data.rows[0].id, other.id);

  const customerSearchDoesNotMatchInvoice = await request
    .get(`/api/v1/sales?search=${encodeURIComponent(other.invoiceNumber)}&page=1&pageSize=20`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(customerSearchDoesNotMatchInvoice.status, 200);
  assert.equal(customerSearchDoesNotMatchInvoice.body.data.rows.length, 0);
});

test("integration: sales list filters by date range inclusively", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);

  await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-10T08:00:00.000Z"
  });
  const inRange = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-15T12:00:00.000Z"
  });
  await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-20T18:00:00.000Z"
  });

  const filtered = await request
    .get("/api/v1/sales?salesDateFrom=2026-06-12T00:00:00.000Z&salesDateTo=2026-06-18T23:59:59.999Z&page=1&pageSize=20")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(filtered.status, 200);
  assert.equal(filtered.body.data.rows.length, 1);
  assert.equal(filtered.body.data.rows[0].id, inRange.id);
});

test("integration: sales list filters due and paid using outstanding amount and sorts due by outstanding descending", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer, cashierId } = await setupSalesContext(tenantId, userId, request, token);

  const smallerDueSale = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: new Date("2026-06-15T10:00:00.000Z").toISOString(),
    receivedAmount: 0,
    quantity: 5,
    rate: 10
  });
  const largerDueSale = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: new Date("2026-06-14T10:00:00.000Z").toISOString(),
    receivedAmount: 0,
    quantity: 9,
    rate: 10
  });
  const paidSale = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: new Date("2026-06-16T10:00:00.000Z").toISOString(),
    receivedAmount: 59,
    quantity: 5,
    rate: 10,
    cashierId
  });

  const dueFiltered = await request.get("/api/v1/sales?paymentStatus=DUE&page=1&pageSize=20").set("Authorization", `Bearer ${token}`);
  assert.equal(dueFiltered.status, 200);
  assert.equal(dueFiltered.body.data.rows.length, 2);
  assert.equal(dueFiltered.body.data.rows[0].id, largerDueSale.id);
  assert.equal(dueFiltered.body.data.rows[1].id, smallerDueSale.id);
  assert.ok(Number(dueFiltered.body.data.rows[0].dueAmount) >= Number(dueFiltered.body.data.rows[1].dueAmount));
  assert.ok(Number(dueFiltered.body.data.rows[0].dueAmount) > 0);

  const paidFiltered = await request.get("/api/v1/sales?paymentStatus=PAID&page=1&pageSize=20").set("Authorization", `Bearer ${token}`);
  assert.equal(paidFiltered.status, 200);
  assert.equal(paidFiltered.body.data.rows.length, 1);
  assert.equal(paidFiltered.body.data.rows[0].id, paidSale.id);
  assert.equal(Number(paidFiltered.body.data.rows[0].dueAmount), 0);
});

test("integration: sales list summary totals use the same filtered dataset across pages", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer, cashierId } = await setupSalesContext(tenantId, userId, request, token);
  const otherCustomer = await prisma.customer.create({ data: { tenantId, name: `Paged Customer ${Date.now()}`, status: "ACTIVE" } });

  await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-11T10:00:00.000Z",
    receivedAmount: 0,
    quantity: 5,
    rate: 10
  });
  await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-12T10:00:00.000Z",
    receivedAmount: 59,
    quantity: 5,
    rate: 10,
    cashierId
  });
  const cancelled = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-13T10:00:00.000Z",
    receivedAmount: 0,
    quantity: 10,
    rate: 10
  });
  await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: otherCustomer.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-14T10:00:00.000Z",
    receivedAmount: 0,
    quantity: 5,
    rate: 10
  });
  const cancelResponse = await request
    .post(`/api/v1/sales/${cancelled.id}/cancel`)
    .set("Authorization", `Bearer ${token}`)
    .send({ idempotencyKey: `cancel-summary-${Date.now()}` });
  assert.equal(cancelResponse.status, 200);

  const filtered = await request
    .get(`/api/v1/sales?search=${encodeURIComponent(customer.name)}&page=1&pageSize=1`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(filtered.status, 200);
  assert.equal(filtered.body.data.total, 2);
  assert.equal(filtered.body.data.summary.salesRecords, 2);
  assert.equal(Number(filtered.body.data.summary.totalBilling), 118);
  assert.equal(Number(filtered.body.data.summary.totalReceived), 59);
  assert.equal(Number(filtered.body.data.summary.totalDue), 59);
});

test("integration: sales pdf export uses filtered totals and excludes cancelled sales", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer, cashierId } = await setupSalesContext(tenantId, userId, request, token);

  const smallerDueSale = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-19T10:00:00.000Z",
    receivedAmount: 0,
    quantity: 5,
    rate: 10
  });
  const largerDueSale = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-20T10:00:00.000Z",
    receivedAmount: 0,
    quantity: 9,
    rate: 10
  });
  const paidSale = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-18T10:00:00.000Z",
    receivedAmount: 59,
    quantity: 5,
    rate: 10,
    cashierId
  });
  const cancelledSale = await createSaleRecord({
    request,
    token,
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    salesDate: "2026-06-17T10:00:00.000Z",
    receivedAmount: 0,
    quantity: 10,
    rate: 10
  });
  const cancelResponse = await request
    .post(`/api/v1/sales/${cancelledSale.id}/cancel`)
    .set("Authorization", `Bearer ${token}`)
    .send({ idempotencyKey: `cancel-export-${Date.now()}` });
  assert.equal(cancelResponse.status, 200);

  const pdf = await request
    .get("/api/v1/sales/export/pdf?paymentStatus=DUE&salesDateFrom=2026-06-01T00:00:00.000Z&salesDateTo=2026-06-30T23:59:59.999Z")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(pdf.status, 200);
  assert.match(String(pdf.headers["content-type"]), /application\/pdf/);
  assert.match(String(pdf.headers["content-disposition"]), /brickops-sales-due-01-Jun-2026-to-30-Jun-2026\.pdf/);

  const content = Buffer.isBuffer(pdf.body) ? pdf.body.toString("utf8") : String(pdf.text ?? "");
  assert.match(content, /Sales Report/);
  assert.match(content, /Payment Status/);
  assert.match(content, /Due/);
  assert.match(content, /Total sales entries/);
  assert.match(content, /INV-2026-000001|INV-2026-00000/);
  assert.ok(content.includes(smallerDueSale.invoiceNumber));
  assert.ok(content.includes(largerDueSale.invoiceNumber));
  assert.ok(!content.includes(paidSale.invoiceNumber));
  assert.ok(!content.includes(cancelledSale.invoiceNumber));
  assert.ok(content.indexOf(largerDueSale.invoiceNumber) < content.indexOf(smallerDueSale.invoiceNumber));
  assert.match(content, /Rs 59\.00/);
});

test("integration: create sale is replay-safe and deducts stock once", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);

  const payload = {
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-replay-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 20, rate: 10 }]
  };

  const first = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(payload);
  const replay = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(first.status, 201);
  assert.equal(replay.status, 200);
  assert.equal(first.body.data.salesStatus, "COMPLETED");

  const stock = await prisma.finishedGoodsStock.findUniqueOrThrow({ where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } } });
  assert.equal(String(stock.availableQuantity), "80");
});

test("integration: insufficient stock is rejected atomically", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);

  const created = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-insufficient-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 500, rate: 10 }]
  });
  assert.equal(created.status, 400);
  assert.equal(created.body.error.code, "INSUFFICIENT_FINISHED_STOCK");

  const ledger = await prisma.productionLedger.count({ where: { tenantId, referenceType: "SALE" } });
  assert.equal(ledger, 0);
});

test("integration: cancel sale is replay-safe and reverses stock", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);

  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-cancel-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 10, rate: 10 }]
  });
  assert.equal(sale.status, 201);
  const saleId = sale.body.data.id as string;

  const cancelKey = `cancel-${Date.now()}`;
  const c1 = await request.post(`/api/v1/sales/${saleId}/cancel`).set("Authorization", `Bearer ${token}`).send({ idempotencyKey: cancelKey });
  const c2 = await request.post(`/api/v1/sales/${saleId}/cancel`).set("Authorization", `Bearer ${token}`).send({ idempotencyKey: cancelKey });
  assert.equal(c1.status, 200);
  assert.equal(c2.status, 200);

  const stock = await prisma.finishedGoodsStock.findUniqueOrThrow({ where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } } });
  assert.equal(String(stock.availableQuantity), "100");
});

test("integration: sale with transportation persists deterministic totals and immutable snapshot fields", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer, cashierId } = await setupSalesContext(tenantId, userId, request, token);

  const created = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-transport-${Date.now()}`,
    invoiceType: "GST",
    receivedAmount: 100,
    paymentMethod: "CASH",
    cashierId,
    transportCharge: 50,
    transportNotes: "Local unloading by customer request",
    items: [{ brickSizeId: brick.id, quantity: 10, rate: 20 }]
  });
  assert.equal(created.status, 201);

  const saleId = created.body.data.id as string;
  const sale = await prisma.sale.findUniqueOrThrow({ where: { id: saleId } });
  assert.equal(String(sale.subtotalAmount), "200");
  assert.equal(String(sale.transportCharge), "50");
  assert.equal(String(sale.taxableAmount), "250");
  assert.equal(String(sale.gstAmount), "45");
  assert.equal(String(sale.totalAmount), "295");
  assert.equal(String(sale.paidAmount), "100");
  assert.equal(String(sale.dueAmount), "195");
  assert.equal(sale.transportNotes, "Local unloading by customer request");

  const snapshot = await prisma.invoiceSnapshot.findUniqueOrThrow({ where: { saleId } });
  assert.equal(String(snapshot.subtotalAmount), "200");
  assert.equal(String(snapshot.transportCharge), "50");
  assert.equal(String(snapshot.taxableAmount), "250");
  assert.equal(String(snapshot.gstAmount), "45");
  assert.equal(String(snapshot.totalAmount), "295");
  assert.equal(snapshot.transportNotes, "Local unloading by customer request");
});

test("integration: sale cashier integration validates cashier requirement, updates cashier balance, and blocks cancel when active payment exists", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);

  // 1. Create a cashier
  const cashierRes = await request.post("/api/v1/cashiers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      userId,
      plantId: plant.id,
      openingBalance: 5000,
      isActive: true
    });
  assert.equal(cashierRes.status, 201);
  const cashierId = cashierRes.body.data.id;

  // 2. Try to create paid sale without cashierId -> should fail validation (since receivedAmount > 0)
  const badRes = await request.post("/api/v1/sales")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId: plant.id,
      customerId: customer.id,
      salesDate: new Date().toISOString(),
      idempotencyKey: `sale-bad-${Date.now()}`,
      receivedAmount: 100,
      paymentMethod: "CASH",
      items: [{ brickSizeId: brick.id, quantity: 10, rate: 20 }]
    });
  assert.equal(badRes.status, 422);

  // 3. Create paid sale with cashierId -> should succeed and update cashier balance
  const key = `sale-cashier-${Date.now()}`;
  const res = await request.post("/api/v1/sales")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId: plant.id,
      customerId: customer.id,
      salesDate: new Date().toISOString(),
      idempotencyKey: key,
      receivedAmount: 100,
      paymentMethod: "CASH",
      cashierId,
      items: [{ brickSizeId: brick.id, quantity: 10, rate: 20 }]
    });
  assert.equal(res.status, 201);

  // 4. Verify cashier balance is incremented by 100 (money coming in - query computed summary from API)
  const summaryRes = await request.get(`/api/v1/cashiers/${cashierId}/summary`).set("Authorization", `Bearer ${token}`);
  assert.equal(summaryRes.status, 200);
  assert.equal(String(summaryRes.body.data.currentBalance), "5100");

  // 5. Verify cashier ledger entry is created (schema uses creditAmount / transactionType)
  const ledger = await prisma.cashierLedger.findFirstOrThrow({ where: { tenantId, cashierId, transactionType: "CUSTOMER_PAYMENT" } });
  assert.equal(String(ledger.creditAmount), "100");
  assert.equal(ledger.transactionType, "CUSTOMER_PAYMENT");

  // 6. Verify that cancelling the sale is restricted since there is an active payment allocation
  const saleId = res.body.data.id;
  const cancelRes = await request.post(`/api/v1/sales/${saleId}/cancel`)
    .set("Authorization", `Bearer ${token}`)
    .send({ idempotencyKey: `cancel-block-${Date.now()}` });
  assert.equal(cancelRes.status, 400);
  assert.match(cancelRes.body.error.message, /Reverse the payment before changing financial details/);
});
