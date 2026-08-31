import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function seed(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({ data: { tenantId, name: `Inv Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Inv Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const customer = await prisma.customer.create({ data: { tenantId, name: `Inv Customer ${Date.now()}`, status: "ACTIVE", gstin: `23ABCDE${String(Date.now()).slice(-4)}F1Z5` } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 500 } });
  return { plant, brick, customer };
}

test("integration: invoice snapshot remains immutable after master updates", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await seed(tenantId, userId);

  // This is the pre-GST-V2 invoice snapshot regression. Omitting invoiceType intentionally
  // exercises the legacy compatibility path; GST V2 snapshot immutability has dedicated tests.
  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `invoice-immut-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 10, rate: 20 }]
  });
  assert.equal(sale.status, 201);
  const saleId = sale.body.data.id as string;

  const before = await request.get(`/api/v1/invoices/${saleId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(before.status, 200);

  await prisma.customer.update({ where: { id: customer.id }, data: { name: "MUTATED CUSTOMER", address: "Changed Address" } });
  await prisma.brickSize.update({ where: { id: brick.id }, data: { name: "MUTATED BRICK" } });

  const after = await request.get(`/api/v1/invoices/${saleId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(after.status, 200);
  assert.equal(after.body.data.customerName, before.body.data.customerName);
  assert.equal(after.body.data.items[0].itemName, before.body.data.items[0].itemName);
});

test("integration: concurrent invoice numbering stays unique and replay-safe", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await seed(tenantId, userId);

  const payloadA = {
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `invoice-race-a-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 5, rate: 11 }]
  };
  const payloadB = {
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `invoice-race-b-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 6, rate: 12 }]
  };

  const [a, b] = await Promise.all([
    request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(payloadA),
    request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(payloadB)
  ]);
  assert.equal(a.status, 201);
  assert.equal(b.status, 201);
  assert.notEqual(a.body.data.invoiceNumber, b.body.data.invoiceNumber);
  assert.match(a.body.data.invoiceNumber, /^INV-\d{4}-\d{6}$/);

  const replay = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(payloadA);
  assert.equal(replay.status, 200);
  assert.equal(replay.body.data.invoiceNumber, a.body.data.invoiceNumber);

  const snapshots = await prisma.invoiceSnapshot.count({ where: { tenantId } });
  assert.equal(snapshots, 2);
});

test("integration: sales ledger includes SALE_CANCELLED and supports pagination/filter", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick, customer } = await seed(tenantId, userId);

  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `ledger-cancel-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 9, rate: 10 }]
  });
  assert.equal(sale.status, 201);
  const saleId = sale.body.data.id as string;

  const cancelled = await request.post(`/api/v1/sales/${saleId}/cancel`).set("Authorization", `Bearer ${token}`).send({ idempotencyKey: `cancel-${Date.now()}` });
  assert.equal(cancelled.status, 200);

  const list = await request.get(`/api/v1/sales-ledger/${saleId}?page=1&pageSize=2&ledgerType=SALE_CANCELLED`).set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.data.page, 1);
  assert.ok(list.body.data.rows.some((r: any) => r.ledgerType === "SALE_CANCELLED"));
});
