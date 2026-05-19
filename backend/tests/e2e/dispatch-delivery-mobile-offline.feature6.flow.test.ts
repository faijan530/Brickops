import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";

test("e2e: dispatch + delivery flow prevents duplicates and stays replay-safe", async () => {
  const request = supertest(app);
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const register = await request.post("/api/v1/auth/register").send({
    businessName: `M6 E2E ${Date.now()}`,
    ownerName: "Owner",
    mobile,
    password: "Password@123"
  });
  assert.equal(register.status, 201);
  const token = register.body.data.accessToken as string;
  const tenantId = register.body.data.tenant.id as string;
  const userId = register.body.data.user.id as string;

  const plant = await prisma.plant.create({ data: { tenantId, name: `Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 100 } });
  const customer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Customer ${Date.now()}` });
  assert.equal(customer.status, 201);

  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.body.data.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 20, rate: 12 }]
  });
  assert.equal(sale.status, 201);

  const dispatchKey = `dispatch-${Date.now()}`;
  const dispatch = await request.post("/api/v1/dispatches").set("Authorization", `Bearer ${token}`).send({
    saleId: sale.body.data.id,
    vehicleNumber: "MP09ZZ9988",
    driverName: "Driver Ops",
    dispatchDate: new Date().toISOString(),
    loadingNotes: "Mobile touch workflow",
    idempotencyKey: dispatchKey
  });
  assert.equal(dispatch.status, 201);
  const dispatchReplay = await request.post("/api/v1/dispatches").set("Authorization", `Bearer ${token}`).send({
    saleId: sale.body.data.id,
    vehicleNumber: "MP09ZZ9988",
    driverName: "Driver Ops",
    dispatchDate: new Date().toISOString(),
    idempotencyKey: dispatchKey
  });
  assert.equal(dispatchReplay.status, 200);

  const detail = await request.get(`/api/v1/dispatches/${dispatch.body.data.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(detail.status, 200);

  await request.patch(`/api/v1/dispatches/${dispatch.body.data.id}/status`).set("Authorization", `Bearer ${token}`).send({
    dispatchStatus: "IN_TRANSIT",
    idempotencyKey: `move-${Date.now()}`
  });

  const deliveryKey = `delivery-${Date.now()}`;
  const delivery = await request.post("/api/v1/deliveries").set("Authorization", `Bearer ${token}`).send({
    dispatchId: dispatch.body.data.id,
    deliveredAt: new Date().toISOString(),
    deliveryPhotoUrl: "https://example.com/proof.jpg",
    idempotencyKey: deliveryKey
  });
  assert.equal(delivery.status, 201);
  const replay = await request.post("/api/v1/deliveries").set("Authorization", `Bearer ${token}`).send({
    dispatchId: dispatch.body.data.id,
    deliveredAt: new Date().toISOString(),
    deliveryPhotoUrl: "https://example.com/proof.jpg",
    idempotencyKey: deliveryKey
  });
  assert.equal(replay.status, 200);

  const duplicate = await request.post("/api/v1/deliveries").set("Authorization", `Bearer ${token}`).send({
    dispatchId: dispatch.body.data.id,
    deliveredAt: new Date().toISOString(),
    idempotencyKey: `delivery-dup-${Date.now()}`
  });
  assert.equal(duplicate.status, 409);

  const deliveries = await request.get("/api/v1/deliveries?page=1&pageSize=20").set("Authorization", `Bearer ${token}`);
  assert.equal(deliveries.status, 200);
  assert.ok(deliveries.body.data.total >= 1);
});
