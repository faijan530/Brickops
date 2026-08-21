import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";
import { testRegistrationPlan } from "../helpers/vendor-test.utils";

test("e2e: invoice detail/pdf and sales-ledger are available after sale completion", async () => {
  const request = supertest(app);
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const plan = await testRegistrationPlan();
  const register = await request.post("/api/v1/auth/register").send({
    businessName: `Inv Ledger ${Date.now()}`,
    ownerName: "Owner",
    mobile,
    password: "Password@123",
    ...plan
  });
  assert.equal(register.status, 201, JSON.stringify(register.body));
  const token = register.body.data.accessToken as string;
  const tenantId = register.body.data.tenant.id as string;
  const userId = register.body.data.user.id as string;

  const plant = await prisma.plant.create({ data: { tenantId, name: `Inv E2E Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Inv E2E Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const customer = await prisma.customer.create({ data: { tenantId, name: `Inv E2E Customer ${Date.now()}`, status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 100 } });

  const sale = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: `e2e-invoice-${Date.now()}`,
    items: [{ brickSizeId: brick.id, quantity: 5, rate: 50 }]
  });
  assert.equal(sale.status, 201);
  const saleId = sale.body.data.id as string;

  const invoice = await request.get(`/api/v1/invoices/${saleId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(invoice.status, 200);
  assert.equal(invoice.body.data.saleId, saleId);

  const pdf = await request.get(`/api/v1/invoices/${saleId}/pdf`).set("Authorization", `Bearer ${token}`);
  assert.equal(pdf.status, 200);
  assert.match(pdf.headers["content-type"] as string, /application\/pdf/);

  const ledger = await request.get(`/api/v1/sales-ledger/${saleId}?page=1&pageSize=20`).set("Authorization", `Bearer ${token}`);
  assert.equal(ledger.status, 200);
  assert.ok(Array.isArray(ledger.body.data.rows));
  assert.ok(ledger.body.data.rows.some((row: any) => row.ledgerType === "INVOICE_GENERATED"));
});
