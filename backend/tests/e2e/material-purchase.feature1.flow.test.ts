import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant, createVendor } from "../helpers/vendor-test.utils";

async function seedForPurchase(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({ data: { tenantId, name: `E2E Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const unit = await prisma.unit.create({ data: { tenantId, name: `E2E Unit ${Date.now()}`, code: `EU${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" } });
  const material = await prisma.materialType.create({ data: { tenantId, name: `E2E Material ${Date.now()}`, unitId: unit.id, status: "ACTIVE" } });
  const cashier = await prisma.cashier.create({ data: { tenantId, plantId: plant.id, userId, createdBy: userId, openingBalance: 0 } });
  return { plant, material, cashier };
}

test("e2e: create full paid, partial, and due purchases", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendor = await createVendor(token, { name: `E2E MP Vendor ${Date.now()}` });
  assert.equal(vendor.status, 201);
  const vendorId = vendor.body.data.id as string;
  const { plant, material, cashier } = await seedForPurchase(tenantId, userId);

  const full = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id, vendorId, materialId: material.id, quantity: 2, rate: 100, transportCost: 0,
    paymentStatus: "PAID", paidAmount: 200, paymentMethod: "CASH", cashierId: cashier.id, purchaseDate: new Date().toISOString(), idempotencyKey: `e2e-full-${Date.now()}`
  });
  assert.equal(full.status, 201);

  const partial = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id, vendorId, materialId: material.id, quantity: 2, rate: 100, transportCost: 0,
    paymentStatus: "PARTIAL", paidAmount: 50, paymentMethod: "UPI", cashierId: cashier.id, purchaseDate: new Date().toISOString(), idempotencyKey: `e2e-partial-${Date.now()}`
  });
  assert.equal(partial.status, 201);

  const due = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id, vendorId, materialId: material.id, quantity: 1, rate: 100, transportCost: 0,
    paymentStatus: "DUE", paidAmount: 0, purchaseDate: new Date().toISOString(), idempotencyKey: `e2e-due-${Date.now()}`
  });
  assert.equal(due.status, 201);
});

test("e2e: duplicate prevention for offline replay style retries", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendor = await createVendor(token, { name: `E2E MP Vendor 2 ${Date.now()}` });
  assert.equal(vendor.status, 201);
  const vendorId = vendor.body.data.id as string;
  const { plant, material } = await seedForPurchase(tenantId, userId);

  const key = `e2e-replay-${Date.now()}`;
  const payload = { plantId: plant.id, vendorId, materialId: material.id, quantity: 1, rate: 100, paymentStatus: "DUE", paidAmount: 0, purchaseDate: new Date().toISOString(), idempotencyKey: key };

  const a = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send(payload);
  const b = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(a.status, 201);
  assert.equal(b.status, 200);

  const rows = await prisma.materialPurchase.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(rows.length, 1);
});

test("e2e: unauthorized plant selection blocked when membership exists", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendor = await createVendor(token, { name: `E2E MP Vendor 3 ${Date.now()}` });
  assert.equal(vendor.status, 201);
  const vendorId = vendor.body.data.id as string;

  const allowed = await prisma.plant.create({ data: { tenantId, name: `Allow ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  const denied = await prisma.plant.create({ data: { tenantId, name: `Deny ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: allowed.id, isActive: true } });

  const unit = await prisma.unit.create({ data: { tenantId, name: `E2E U ${Date.now()}`, code: `EU${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" } });
  const material = await prisma.materialType.create({ data: { tenantId, name: `E2E M ${Date.now()}`, unitId: unit.id, status: "ACTIVE" } });

  const unauthorized = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: denied.id,
    vendorId,
    materialId: material.id,
    quantity: 1,
    rate: 100,
    paymentStatus: "DUE",
    paidAmount: 0,
    purchaseDate: new Date().toISOString(),
    idempotencyKey: `e2e-denied-${Date.now()}`
  });

  assert.equal(unauthorized.status, 403);
});

test("e2e: purchase rejects missing idempotency and invalid DUE metadata", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendor = await createVendor(token, { name: `E2E MP Vendor 4 ${Date.now()}` });
  assert.equal(vendor.status, 201);
  const vendorId = vendor.body.data.id as string;
  const { plant, material } = await seedForPurchase(tenantId, userId);

  const missingKey = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 1,
    rate: 100,
    paymentStatus: "DUE",
    paidAmount: 0,
    purchaseDate: new Date().toISOString()
  });
  assert.equal(missingKey.status, 422);

  const invalidDue = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 1,
    rate: 100,
    paymentStatus: "DUE",
    paidAmount: 0,
    paymentDate: new Date().toISOString(),
    paymentNotes: "not-allowed",
    purchaseDate: new Date().toISOString(),
    idempotencyKey: `e2e-due-invalid-${Date.now()}`
  });
  assert.equal(invalidDue.status, 422);
});
