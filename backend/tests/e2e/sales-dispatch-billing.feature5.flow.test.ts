import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";

test("e2e: module5 sale-dispatch-delivery flow is replay-safe and updates status", async () => {
  const request = supertest(app);
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const register = await request.post("/api/v1/auth/register").send({
    businessName: `M5 E2E ${Date.now()}`,
    ownerName: "Owner",
    mobile,
    password: "Password@123"
  });
  assert.equal(register.status, 201);
  const token = register.body.data.accessToken as string;
  const tenantId = register.body.data.tenant.id as string;
  const userId = register.body.data.user.id as string;

  const plant = await prisma.plant.create({ data: { tenantId, name: `M5 Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `M5 Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 100 } });

  const customerRes = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `M5 Customer ${Date.now()}` });
  assert.equal(customerRes.status, 201);
  const customerId = customerRes.body.data.id as string;

  const salePayload = {
    plantId: plant.id,
    customerId,
    salesDate: new Date().toISOString(),
    idempotencyKey: `sale-${Date.now()}`,
    receivedAmount: 100,
    items: [{ brickSizeId: brick.id, quantity: 20, rate: 10 }]
  };

  const saleRes = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(salePayload);
  assert.equal(saleRes.status, 201);
  const saleId = saleRes.body.data.id as string;

  const replaySale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(salePayload);
  assert.equal(replaySale.status, 200);

  const dispatchPayload = {
    saleId,
    vehicleNumber: "MP09AB1234",
    driverName: "Driver One",
    dispatchDate: new Date().toISOString(),
    idempotencyKey: `dispatch-${Date.now()}`
  };
  const dispatchRes = await request.post("/api/v1/dispatches").set("Authorization", `Bearer ${token}`).send(dispatchPayload);
  assert.equal(dispatchRes.status, 201);
  const dispatchId = dispatchRes.body.data.id as string;

  const inTransit = await request.patch(`/api/v1/dispatches/${dispatchId}/status`).set("Authorization", `Bearer ${token}`).send({
    dispatchStatus: "IN_TRANSIT",
    idempotencyKey: `dispatch-status-${Date.now()}`
  });
  assert.equal(inTransit.status, 200);
  const inTransitReplay = await request.patch(`/api/v1/dispatches/${dispatchId}/status`).set("Authorization", `Bearer ${token}`).send({
    dispatchStatus: "IN_TRANSIT",
    idempotencyKey: `dispatch-status-${Date.now()}`
  });
  assert.ok([200, 400].includes(inTransitReplay.status));

  const deliveryPayload = { dispatchId, deliveredAt: new Date().toISOString(), idempotencyKey: `delivery-${Date.now()}` };
  const delivery = await request.post("/api/v1/deliveries").set("Authorization", `Bearer ${token}`).send(deliveryPayload);
  assert.equal(delivery.status, 201);
  const replayDelivery = await request.post("/api/v1/deliveries").set("Authorization", `Bearer ${token}`).send(deliveryPayload);
  assert.equal(replayDelivery.status, 200);

  const invoice = await request.get(`/api/v1/invoices/${saleId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(invoice.status, 200);
  assert.ok(invoice.body.data.invoiceNumber);

  const summary = await request.get("/api/v1/dispatch-dashboard/summary").set("Authorization", `Bearer ${token}`);
  assert.equal(summary.status, 200);
  assert.equal(typeof summary.body.data.todayDeliveries, "number");
});
