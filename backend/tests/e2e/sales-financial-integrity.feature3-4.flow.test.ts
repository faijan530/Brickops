import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";

test("e2e: stock availability + sale completion + replay keep stock and financial consistency", async () => {
  const request = supertest(app);
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const register = await request.post("/api/v1/auth/register").send({
    businessName: `M54 Integrity ${Date.now()}`,
    ownerName: "Owner",
    mobile,
    password: "Password@123"
  });
  assert.equal(register.status, 201);
  const token = register.body.data.accessToken as string;
  const tenantId = register.body.data.tenant.id as string;
  const userId = register.body.data.user.id as string;

  const plant = await prisma.plant.create({
    data: { tenantId, name: `M54 Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  const plantId = plant.id;
  await prisma.userPlant.create({ data: { tenantId, userId, plantId, isActive: true } });

  const brickRes = await request.post("/api/v1/bricks").set("Authorization", `Bearer ${token}`).send({
    name: `M54 Brick ${Date.now()}`,
    sizeLabel: "4x8"
  });
  assert.equal(brickRes.status, 201);
  const brickSizeId = brickRes.body.data.id as string;

  await prisma.finishedGoodsStock.create({
    data: { tenantId, plantId, brickSizeId, availableQuantity: 200, damagedQuantity: 0 }
  });

  const customerRes = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `M54 Customer ${Date.now()}` });
  assert.equal(customerRes.status, 201);
  const customerId = customerRes.body.data.id as string;

  const availability = await request
    .get(`/api/v1/finished-stock/availability?plantId=${plantId}&brickSizeIds=${brickSizeId}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(availability.status, 200);
  assert.ok(Number(availability.body.data[0].availableQuantity) >= 200);

  const cashier = await prisma.cashier.create({
    data: { tenantId, plantId, userId, createdBy: userId, openingBalance: 0 }
  });

  const salePayload = {
    plantId,
    customerId,
    cashierId: cashier.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `m54-sale-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 30,
    paymentMethod: "CASH",
    transportCharge: 40,
    transportNotes: "Manual loading support",
    items: [{ brickSizeId, quantity: 50, rate: 10 }]
  };
  const createdSale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(salePayload);
  assert.equal(createdSale.status, 201);
  const replaySale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(salePayload);
  assert.equal(replaySale.status, 200);

  const saleId = createdSale.body.data.id as string;
  const saleDetail = await request.get(`/api/v1/sales/${saleId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(saleDetail.status, 200);
  assert.equal(saleDetail.body.data.salesStatus, "COMPLETED");
  assert.equal(Number(saleDetail.body.data.subtotalAmount), 500);
  assert.equal(Number(saleDetail.body.data.transportCharge), 40);
  assert.equal(Number(saleDetail.body.data.taxableAmount), 540);
  assert.equal(Number(saleDetail.body.data.gstAmount), 0);
  assert.equal(Number(saleDetail.body.data.totalAmount), 540);

  const ledger = await request.get(`/api/v1/customer-ledger/${customerId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(ledger.status, 200);
  assert.ok(ledger.body.data.rows.some((row: any) => row.referenceType === "SALE"));

  const summary = await request.get(`/api/v1/customer-summary/${customerId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(summary.status, 200);
  assert.equal(Number(summary.body.data.currentOutstanding), Number(summary.body.data.totalSales) - Number(summary.body.data.totalReceived));

  const invoice = await request.get(`/api/v1/invoices/${saleId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(invoice.status, 200);
  assert.equal(Number(invoice.body.data.transportCharge), 40);
  assert.equal(Number(invoice.body.data.taxableAmount), 540);
  assert.equal(invoice.body.data.transportNotes, "Manual loading support");
});

