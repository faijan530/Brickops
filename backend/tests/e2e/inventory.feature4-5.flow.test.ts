import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant, createVendor } from "../helpers/vendor-test.utils";

async function seed(tenantId: string, userId: string) {
  const allowed = await prisma.plant.create({ data: { tenantId, name: `E2E-INV-A-${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  const denied = await prisma.plant.create({ data: { tenantId, name: `E2E-INV-D-${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: allowed.id, isActive: true } });
  const unit = await prisma.unit.create({ data: { tenantId, name: `E2E-INV-U-${Date.now()}`, code: `EI${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" } });
  const material = await prisma.materialType.create({ data: { tenantId, name: `E2E-INV-M-${Date.now()}`, unitId: unit.id, status: "ACTIVE" } });
  return { allowed, denied, unit, material };
}

test("e2e: inventory endpoints enforce plant isolation + scoped sync", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendor = await createVendor(token, { name: `E2E INV Vendor ${Date.now()}` });
  assert.equal(vendor.status, 201);
  const vendorId = vendor.body.data.id as string;
  const { allowed, denied, material, unit } = await seed(tenantId, userId);

  for (const plantId of [allowed.id, denied.id]) {
    await prisma.materialStock.upsert({
      where: { tenantId_plantId_materialId: { tenantId, plantId, materialId: material.id } },
      update: { currentQuantity: plantId === allowed.id ? 2 : 8, unitId: unit.id },
      create: { tenantId, plantId, materialId: material.id, unitId: unit.id, currentQuantity: plantId === allowed.id ? 2 : 8 }
    });
  }

  const deniedStock = await request.get(`/api/v1/material-stock?plantId=${denied.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(deniedStock.status, 403);

  const syncAllowed = await request.get(`/api/v1/inventory-sync?plantId=${allowed.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(syncAllowed.status, 200);
  assert.ok(syncAllowed.body.data.stocks.every((row: { plantId: string }) => row.plantId === allowed.id));

  const summary = await request.get(`/api/v1/material-stock/summary?plantId=${allowed.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(summary.status, 200);
  assert.ok(typeof summary.body.data.totalStockQuantity === "string");
  assert.ok(Array.isArray(summary.body.data.byPlant));

  await prisma.materialPurchase.create({
    data: {
      tenantId,
      plantId: allowed.id,
      vendorId,
      materialId: material.id,
      unitId: unit.id,
      quantity: 1,
      rate: 100,
      materialAmount: 100,
      transportCost: 0,
      totalAmount: 100,
      paymentStatus: "DUE",
      paidAmount: 0,
      dueAmount: 100,
      purchaseDate: new Date(),
      createdBy: userId,
      idempotencyKey: `e2e-inv-${Date.now()}`
    }
  });
});
