import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";
import { testRegistrationPlan } from "../helpers/vendor-test.utils";

test("e2e: stock availability + sale completion + replay keep stock and financial consistency", async () => {
  const request = supertest(app);
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const plan = await testRegistrationPlan();
  const register = await request.post("/api/v1/auth/register").send({
    businessName: `M54 Integrity ${Date.now()}`,
    ownerName: "Owner",
    mobile,
    password: "Password@123",
    ...plan
  });
  assert.equal(register.status, 201, JSON.stringify(register.body));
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

  const idempotencyKey = `m54-sale-${Date.now()}`;
  const payload = {
    plantId,
    customerId,
    salesDate: new Date().toISOString(),
    invoiceType: "NON_GST",
    receivedAmount: 200,
    paymentMethod: "CASH",
    cashierId: cashier.id,
    idempotencyKey,
    items: [{ brickSizeId, quantity: 10, rate: 50 }]
  };

  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(payload);
  const replay = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(sale.status, 201, JSON.stringify(sale.body));
  assert.equal(replay.status, 200, JSON.stringify(replay.body));
  assert.equal(replay.body.data.id, sale.body.data.id);

  const stock = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: { tenantId_plantId_brickSizeId: { tenantId, plantId, brickSizeId } }
  });
  assert.equal(String(stock.availableQuantity), "190");

  const summary = await prisma.customerAccountSummary.findUniqueOrThrow({ where: { customerId } });
  assert.equal(String(summary.totalSales), "500");
  assert.equal(String(summary.totalReceived), "200");
  assert.equal(String(summary.currentOutstanding), "300");

  const customerLedger = await prisma.customerLedger.findMany({ where: { tenantId, customerId, referenceId: sale.body.data.id } });
  assert.equal(customerLedger.length >= 1, true);

  const saleLedgers = await prisma.salesLedger.findMany({ where: { tenantId, saleId: sale.body.data.id } });
  assert.equal(saleLedgers.some((row) => row.ledgerType === "STOCK_DEDUCTED"), true);
  assert.equal(saleLedgers.some((row) => row.ledgerType === "INVOICE_GENERATED"), true);
});
