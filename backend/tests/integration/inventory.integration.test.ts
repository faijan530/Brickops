import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant, createVendor } from "../helpers/vendor-test.utils";

async function seedInventory(tenantId: string, userId: string) {
  const allowed = await prisma.plant.create({ data: { tenantId, name: `INV-A-${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  const denied = await prisma.plant.create({ data: { tenantId, name: `INV-D-${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: allowed.id, isActive: true } });
  const unit = await prisma.unit.create({ data: { tenantId, name: `INV-U-${Date.now()}`, code: `IU${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" } });
  const material = await prisma.materialType.create({ data: { tenantId, name: `INV-M-${Date.now()}`, unitId: unit.id, status: "ACTIVE" } });
  return { allowed, denied, unit, material };
}

test("integration: inventory read APIs enforce plant membership", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendor = await createVendor(token, { name: `INV Vendor ${Date.now()}` });
  assert.equal(vendor.status, 201);
  const vendorId = vendor.body.data.id as string;
  const { allowed, denied, unit, material } = await seedInventory(tenantId, userId);

  await prisma.materialPurchase.create({
    data: {
      tenantId,
      plantId: allowed.id,
      vendorId,
      materialId: material.id,
      unitId: unit.id,
      quantity: 2,
      rate: 100,
      materialAmount: 200,
      transportCost: 0,
      totalAmount: 200,
      paymentStatus: "DUE",
      paidAmount: 0,
      dueAmount: 200,
      purchaseDate: new Date(),
      createdBy: userId,
      idempotencyKey: `inv-seed-a-${Date.now()}`
    }
  });
  await prisma.materialStock.upsert({
    where: { tenantId_plantId_materialId: { tenantId, plantId: denied.id, materialId: material.id } },
    update: { currentQuantity: 5, unitId: unit.id },
    create: { tenantId, plantId: denied.id, materialId: material.id, unitId: unit.id, currentQuantity: 5 }
  });

  const stockDenied = await request.get(`/api/v1/material-stock?plantId=${denied.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(stockDenied.status, 403);

  const summaryDenied = await request.get(`/api/v1/material-stock/summary?plantId=${denied.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(summaryDenied.status, 403);

  const lowDenied = await request.get(`/api/v1/low-stock-alerts?plantId=${denied.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(lowDenied.status, 403);

  const ledgerDenied = await request.get(`/api/v1/material-ledger?plantId=${denied.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(ledgerDenied.status, 403);

  const syncDenied = await request.get(`/api/v1/inventory-sync?plantId=${denied.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(syncDenied.status, 403);

  const stockAll = await request.get("/api/v1/material-stock").set("Authorization", `Bearer ${token}`);
  assert.equal(stockAll.status, 200);
  assert.ok(stockAll.body.data.every((row: { plantId: string }) => row.plantId === allowed.id));
});

test("integration: inventory summary returns operational metrics", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendor = await createVendor(token, { name: `INV Vendor 2 ${Date.now()}` });
  assert.equal(vendor.status, 201);
  const vendorId = vendor.body.data.id as string;
  const { allowed, material, unit } = await seedInventory(tenantId, userId);

  await prisma.materialStock.upsert({
    where: { tenantId_plantId_materialId: { tenantId, plantId: allowed.id, materialId: material.id } },
    update: { currentQuantity: 7, lowStockThreshold: 10, unitId: unit.id },
    create: { tenantId, plantId: allowed.id, materialId: material.id, unitId: unit.id, currentQuantity: 7, lowStockThreshold: 10 }
  });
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
      idempotencyKey: `inv-seed-b-${Date.now()}`
    }
  });

  const summary = await request.get("/api/v1/material-stock/summary").set("Authorization", `Bearer ${token}`);
  assert.equal(summary.status, 200);
  assert.ok(typeof summary.body.data.totalStockQuantity === "string");
  assert.ok(typeof summary.body.data.totalStockRows === "number");
  assert.ok(typeof summary.body.data.lowStockMaterialCount === "number");
  assert.ok(Array.isArray(summary.body.data.byPlant));
  assert.ok(Array.isArray(summary.body.data.byMaterial));
});

test("integration: inventory sync is plant-scoped", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendor = await createVendor(token, { name: `INV Vendor 3 ${Date.now()}` });
  assert.equal(vendor.status, 201);
  const vendorId = vendor.body.data.id as string;
  const { allowed, denied, material, unit } = await seedInventory(tenantId, userId);

  for (const plantId of [allowed.id, denied.id]) {
    await prisma.materialStock.upsert({
      where: { tenantId_plantId_materialId: { tenantId, plantId, materialId: material.id } },
      update: { currentQuantity: plantId === allowed.id ? 3 : 9, unitId: unit.id },
      create: { tenantId, plantId, materialId: material.id, unitId: unit.id, currentQuantity: plantId === allowed.id ? 3 : 9 }
    });
  }

  const sync = await request.get(`/api/v1/inventory-sync?plantId=${allowed.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(sync.status, 200);
  assert.ok(sync.body.data.stocks.every((row: { plantId: string }) => row.plantId === allowed.id));
  assert.ok(sync.body.data.purchases.every((row: { plantId: string }) => row.plantId === allowed.id));

  await prisma.materialPurchase.create({
    data: {
      tenantId,
      plantId: denied.id,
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
      idempotencyKey: `inv-seed-c-${Date.now()}`
    }
  });
});

test("integration: material ledger uses deterministic ordering and supports pagination/filter", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { allowed, material, unit } = await seedInventory(tenantId, userId);
  const at = new Date();

  const r1 = await prisma.materialStockLedger.create({
    data: {
      tenantId,
      plantId: allowed.id,
      materialId: material.id,
      ledgerType: "ADJUSTMENT",
      referenceType: "ADJUSTMENT",
      referenceId: randomUUID(),
      quantity: 1,
      balanceAfter: 1,
      createdBy: userId,
      createdAt: at
    }
  });
  const r2 = await prisma.materialStockLedger.create({
    data: {
      tenantId,
      plantId: allowed.id,
      materialId: material.id,
      ledgerType: "ADJUSTMENT",
      referenceType: "ADJUSTMENT",
      referenceId: randomUUID(),
      quantity: 2,
      balanceAfter: 3,
      createdBy: userId,
      createdAt: at
    }
  });

  const rows = await request.get(`/api/v1/material-ledger?plantId=${allowed.id}&ledgerType=ADJUSTMENT&page=1&pageSize=2`).set("Authorization", `Bearer ${token}`);
  assert.equal(rows.status, 200);
  assert.equal(rows.body.data.length, 2);
  const ids = rows.body.data.map((row: { id: string }) => row.id);
  const expected = [r1.id, r2.id].sort((a, b) => b.localeCompare(a));
  assert.deepEqual(ids, expected);
  assert.ok(rows.body.data.every((row: { ledgerType: string }) => row.ledgerType === "ADJUSTMENT"));
  void unit;
});

test("integration: material adjustment concurrency keeps stock and ledger balanceAfter consistent", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { allowed, material, unit } = await seedInventory(tenantId, userId);

  await prisma.materialStock.upsert({
    where: { tenantId_plantId_materialId: { tenantId, plantId: allowed.id, materialId: material.id } },
    update: { currentQuantity: 10, unitId: unit.id },
    create: { tenantId, plantId: allowed.id, materialId: material.id, unitId: unit.id, currentQuantity: 10 }
  });

  const calls = Array.from({ length: 5 }).map((_, i) =>
    request.post("/api/v1/material-adjustments").set("Authorization", `Bearer ${token}`).send({
      plantId: allowed.id,
      materialId: material.id,
      adjustmentType: "DECREMENT",
      quantity: 1,
      reason: "usage",
      idempotencyKey: `inv-adj-${Date.now()}-${i}`
    })
  );
  const responses = await Promise.all(calls);
  responses.forEach((res) => assert.equal(res.status, 201));

  const stock = await prisma.materialStock.findUniqueOrThrow({ where: { tenantId_plantId_materialId: { tenantId, plantId: allowed.id, materialId: material.id } } });
  assert.equal(String(stock.currentQuantity), "5");

  const lastLedger = await prisma.materialStockLedger.findFirstOrThrow({
    where: { tenantId, plantId: allowed.id, materialId: material.id, ledgerType: "ADJUSTMENT" },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }]
  });
  assert.equal(Number(lastLedger.balanceAfter), 5);

  const invalid = await request.post("/api/v1/material-adjustments").set("Authorization", `Bearer ${token}`).send({
    plantId: allowed.id,
    materialId: material.id,
    adjustmentType: "DECREMENT",
    quantity: 6,
    reason: "overdraw",
    idempotencyKey: `inv-adj-neg-${Date.now()}`
  });
  assert.equal(invalid.status, 400);
});

test("integration: material adjustment replay with same idempotency key prevents duplicate ledger", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { allowed, material, unit } = await seedInventory(tenantId, userId);

  await prisma.materialStock.upsert({
    where: { tenantId_plantId_materialId: { tenantId, plantId: allowed.id, materialId: material.id } },
    update: { currentQuantity: 4, unitId: unit.id },
    create: { tenantId, plantId: allowed.id, materialId: material.id, unitId: unit.id, currentQuantity: 4 }
  });

  const key = `inv-adj-replay-${Date.now()}`;
  const payload = {
    plantId: allowed.id,
    materialId: material.id,
    adjustmentType: "INCREMENT",
    quantity: 2,
    reason: "stock correction",
    idempotencyKey: key
  };

  const first = await request.post("/api/v1/material-adjustments").set("Authorization", `Bearer ${token}`).send(payload);
  const replay = await request.post("/api/v1/material-adjustments").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(first.status, 201);
  assert.equal(replay.status, 200);

  const adjustments = await prisma.materialAdjustment.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(adjustments.length, 1);

  const ledgerRows = await prisma.materialStockLedger.findMany({
    where: { tenantId, plantId: allowed.id, materialId: material.id, referenceType: "ADJUSTMENT", referenceId: adjustments[0].id }
  });
  assert.equal(ledgerRows.length, 1);

  const stock = await prisma.materialStock.findUniqueOrThrow({ where: { tenantId_plantId_materialId: { tenantId, plantId: allowed.id, materialId: material.id } } });
  assert.equal(String(stock.currentQuantity), "6");
});

test("integration: material ledger is append-only (no edit/delete API)", async () => {
  const { request, token } = await registerTenant();
  const patchAttempt = await request.patch("/api/v1/material-ledger/some-id").set("Authorization", `Bearer ${token}`).send({ notes: "edit" });
  const deleteAttempt = await request.delete("/api/v1/material-ledger/some-id").set("Authorization", `Bearer ${token}`);
  assert.ok([404, 405].includes(patchAttempt.status));
  assert.ok([404, 405].includes(deleteAttempt.status));
});
