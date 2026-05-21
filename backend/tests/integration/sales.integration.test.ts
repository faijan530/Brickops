import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function setupSalesContext(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({ data: { tenantId, name: `Sales Plant ${Date.now()}-${Math.random()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Sales Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const customer = await prisma.customer.create({ data: { tenantId, name: `Sales Customer ${Date.now()}`, status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 100 } });
  return { plant, brick, customer };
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
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);

  const created = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-transport-${Date.now()}`,
    invoiceType: "GST",
    receivedAmount: 100,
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
