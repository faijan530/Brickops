import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function setupSalesContext(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({
    data: { tenantId, name: `Sales Plant ${Date.now()}-${Math.random()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Sales Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const customer = await prisma.customer.create({ data: { tenantId, name: `Sales Customer ${Date.now()}`, status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 100 } });
  return { plant, brick, customer };
}

test("integration: sales list supports search, date filters, and pagination metadata", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);

  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-search-${Date.now()}`,
    initialStatus: "DRAFT",
    items: [{ brickSizeId: brick.id, quantity: 5, rate: 10 }]
  });
  assert.equal(sale.status, 201);

  const list = await request.get(`/api/v1/sales?search=${encodeURIComponent(customer.name)}&page=1&pageSize=10`).set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.ok(Array.isArray(list.body.data.rows));
  assert.equal(typeof list.body.data.total, "number");
  assert.equal(list.body.data.page, 1);
});

test("integration: replay-safe confirm prevents duplicate stock deduction", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);

  const created = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-replay-${Date.now()}`,
    initialStatus: "DRAFT",
    items: [{ brickSizeId: brick.id, quantity: 20, rate: 10 }]
  });
  assert.equal(created.status, 201);
  const saleId = created.body.data.id as string;

  const statusIdempotencyKey = `status-idem-${Date.now()}`;
  const first = await request.patch(`/api/v1/sales/${saleId}/status`).set("Authorization", `Bearer ${token}`).send({
    salesStatus: "CONFIRMED",
    idempotencyKey: statusIdempotencyKey
  });
  const replay = await request.patch(`/api/v1/sales/${saleId}/status`).set("Authorization", `Bearer ${token}`).send({
    salesStatus: "CONFIRMED",
    idempotencyKey: statusIdempotencyKey
  });
  assert.equal(replay.status, 200);

  const stock = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } }
  });
  assert.equal(String(stock.availableQuantity), "80");
});

test("integration: confirm concurrency allows only one DRAFT->CONFIRMED transition", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);

  const created = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-race-${Date.now()}`,
    initialStatus: "DRAFT",
    items: [{ brickSizeId: brick.id, quantity: 15, rate: 10 }]
  });
  assert.equal(created.status, 201);
  const saleId = created.body.data.id as string;
  const [a, b] = await Promise.all([
    request.patch(`/api/v1/sales/${saleId}/status`).set("Authorization", `Bearer ${token}`).send({
      salesStatus: "CONFIRMED",
      idempotencyKey: `race-a-${Date.now()}`
    }),
    request.patch(`/api/v1/sales/${saleId}/status`).set("Authorization", `Bearer ${token}`).send({
      salesStatus: "CONFIRMED",
      idempotencyKey: `race-b-${Date.now()}`
    })
  ]);

  const statuses = [a.status, b.status].sort((x, y) => x - y);
  assert.deepEqual(statuses, [200, 409]);

  const stock = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } }
  });
  assert.equal(String(stock.availableQuantity), "85");
});

test("integration: confirm rejects when finished stock is insufficient", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);

  const created = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-insufficient-${Date.now()}`,
    initialStatus: "DRAFT",
    items: [{ brickSizeId: brick.id, quantity: 500, rate: 10 }]
  });
  assert.equal(created.status, 201);
  const saleId = created.body.data.id as string;

  const denied = await request.patch(`/api/v1/sales/${saleId}/status`).set("Authorization", `Bearer ${token}`).send({
    salesStatus: "CONFIRMED",
    idempotencyKey: `sale-insufficient-confirm-${Date.now()}`
  });
  assert.equal(denied.status, 400);
  assert.equal(denied.body.error.code, "INSUFFICIENT_FINISHED_STOCK");
});

test("integration: rollback integrity preserves stock and financial state if confirm fails mid-transaction", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await setupSalesContext(tenantId, userId);
  const saleIdempotencyKey = `sale-rollback-${Date.now()}`;
  const created = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: saleIdempotencyKey,
    initialStatus: "DRAFT",
    receivedAmount: 10,
    items: [{ brickSizeId: brick.id, quantity: 5, rate: 10 }]
  });
  assert.equal(created.status, 201);
  const saleId = created.body.data.id as string;

  await prisma.customerPayment.create({
    data: {
      tenantId,
      customerId: customer.id,
      paymentMethod: "CASH",
      amount: 1,
      paymentDate: new Date(),
      receivedByUserId: userId,
      idempotencyKey: `${saleIdempotencyKey}:sale-pay`
    }
  });

  const beforeStock = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } }
  });

  const failed = await request.patch(`/api/v1/sales/${saleId}/status`).set("Authorization", `Bearer ${token}`).send({
    salesStatus: "CONFIRMED",
    idempotencyKey: `sale-rollback-confirm-${Date.now()}`
  });
  assert.ok(failed.status >= 400);

  const sale = await prisma.sale.findFirstOrThrow({ where: { tenantId, id: saleId } });
  assert.equal(sale.salesStatus, "DRAFT");
  assert.equal(sale.invoiceNumber, null);

  const afterStock = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } }
  });
  assert.equal(String(afterStock.availableQuantity), String(beforeStock.availableQuantity));

  const productionLedger = await prisma.productionLedger.count({ where: { tenantId, referenceType: "SALE", referenceId: saleId } });
  const customerLedger = await prisma.customerLedger.count({ where: { tenantId, customerId: customer.id, referenceType: "SALE", referenceId: saleId } });
  const stockDeductedLedger = await prisma.salesLedger.count({ where: { tenantId, saleId, ledgerType: "STOCK_DEDUCTED" } });
  assert.equal(productionLedger, 0);
  assert.equal(customerLedger, 0);
  assert.equal(stockDeductedLedger, 0);
});

test("integration: sales and stock availability endpoints are plant-isolated", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const allowedPlant = await prisma.plant.create({ data: { tenantId, name: `Allowed ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  const deniedPlant = await prisma.plant.create({ data: { tenantId, name: `Denied ${Date.now()}`, address: "B", state: "MP", district: "Satna", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: allowedPlant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Iso Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const customer = await prisma.customer.create({ data: { tenantId, name: `Iso Customer ${Date.now()}`, status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: deniedPlant.id, brickSizeId: brick.id, availableQuantity: 50 } });

  const deniedSale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: deniedPlant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-plant-isolation-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 1, rate: 10 }]
  });
  assert.equal(deniedSale.status, 403);

  const deniedAvailability = await request
    .get(`/api/v1/finished-stock/availability?plantId=${deniedPlant.id}&brickSizeIds=${brick.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(deniedAvailability.status, 403);
});
