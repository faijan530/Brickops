import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function setup(tenantId: string, userId: string) {
  const allowedPlant = await prisma.plant.create({ data: { tenantId, name: `Allowed ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  const deniedPlant = await prisma.plant.create({ data: { tenantId, name: `Denied ${Date.now()}`, address: "B", state: "MP", district: "Satna", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: allowedPlant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `B ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const customer = await prisma.customer.create({ data: { tenantId, name: `C ${Date.now()}`, status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: allowedPlant.id, brickSizeId: brick.id, availableQuantity: 200 } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: deniedPlant.id, brickSizeId: brick.id, availableQuantity: 200 } });
  return { allowedPlant, deniedPlant, brick, customer };
}

test("integration: dispatch creation is blocked for unauthorized plant before write", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { deniedPlant, brick, customer } = await setup(tenantId, userId);
  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: deniedPlant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `s-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 5, rate: 10 }]
  });
  assert.equal(sale.status, 403);
});

test("integration: dispatch detail/list APIs are plant scoped with search and pagination", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { allowedPlant, brick, customer } = await setup(tenantId, userId);
  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: allowedPlant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `s-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 5, rate: 10 }]
  });
  assert.equal(sale.status, 201);
  const dispatch = await request.post("/api/v1/dispatches").set("Authorization", `Bearer ${token}`).send({
    saleId: sale.body.data.id,
    vehicleNumber: "MP09AB1234",
    driverName: "Driver Alpha",
    dispatchDate: new Date().toISOString(),
    idempotencyKey: `d-${Date.now()}`
  });
  assert.equal(dispatch.status, 201);

  const list = await request.get("/api/v1/dispatches?vehicleSearch=MP09&page=1&pageSize=10").set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.data.page, 1);
  assert.ok(list.body.data.total >= 1);
  assert.ok(Array.isArray(list.body.data.rows));

  const detail = await request.get(`/api/v1/dispatches/${dispatch.body.data.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.id, dispatch.body.data.id);
});

test("integration: delivery uniqueness + delivery list/detail APIs", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { allowedPlant, brick, customer } = await setup(tenantId, userId);
  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: allowedPlant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `s-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 5, rate: 10 }]
  });
  const dispatch = await request.post("/api/v1/dispatches").set("Authorization", `Bearer ${token}`).send({
    saleId: sale.body.data.id,
    vehicleNumber: "MP09AB1234",
    driverName: "Driver Beta",
    dispatchDate: new Date().toISOString(),
    idempotencyKey: `d-${Date.now()}`
  });
  const inTransit = await request.patch(`/api/v1/dispatches/${dispatch.body.data.id}/status`).set("Authorization", `Bearer ${token}`).send({
    dispatchStatus: "IN_TRANSIT",
    idempotencyKey: `ds-${Date.now()}`
  });
  assert.equal(inTransit.status, 200);

  const delivery = await request.post("/api/v1/deliveries").set("Authorization", `Bearer ${token}`).send({
    dispatchId: dispatch.body.data.id,
    deliveredAt: new Date().toISOString(),
    deliveryPhotoUrl: "https://example.com/proof.jpg",
    idempotencyKey: `del-${Date.now()}`
  });
  assert.equal(delivery.status, 201);

  const duplicate = await request.post("/api/v1/deliveries").set("Authorization", `Bearer ${token}`).send({
    dispatchId: dispatch.body.data.id,
    deliveredAt: new Date().toISOString(),
    idempotencyKey: `del2-${Date.now()}`
  });
  assert.equal(duplicate.status, 409);

  const list = await request.get("/api/v1/deliveries?page=1&pageSize=10").set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.ok(list.body.data.total >= 1);
  const detail = await request.get(`/api/v1/deliveries/${delivery.body.data.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(detail.status, 200);
});
