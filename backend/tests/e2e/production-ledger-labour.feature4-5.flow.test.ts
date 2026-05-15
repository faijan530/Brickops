import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function seedLabourContext(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({ data: { tenantId, name: `E2E Labour Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `E2E Labour Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const production = await prisma.production.create({
    data: {
      tenantId,
      plantId: plant.id,
      brickSizeId: brick.id,
      productionDate: new Date(),
      quantityProduced: 100,
      idempotencyKey: `e2e-l-prod-${Date.now()}`,
      createdBy: userId
    }
  });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 50, damagedQuantity: 0 } });
  return { plant, brick, production };
}

test("e2e: labour replay with same idempotency key is duplicate-safe and production-linked", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, production } = await seedLabourContext(tenantId, userId);

  const key = `e2e-lab-replay-${Date.now()}`;
  const payload = {
    plantId: plant.id,
    productionId: production.id,
    contractorName: "Apex",
    labourGroupName: "Group E2E",
    workerCount: 6,
    workDate: new Date().toISOString(),
    wageAmount: 2800,
    idempotencyKey: key
  };

  const first = await request.post("/api/v1/labour-entries").set("Authorization", `Bearer ${token}`).send(payload);
  const replay = await request.post("/api/v1/labour-entries").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(first.status, 201);
  assert.equal(replay.status, 200);

  const rows = await prisma.labourEntry.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].productionId, production.id);
});

test("e2e: adjustment replay remains duplicate-safe and ledger-consistent", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick } = await seedLabourContext(tenantId, userId);

  const key = `e2e-adj-replay-${Date.now()}`;
  const payload = {
    plantId: plant.id,
    brickSizeId: brick.id,
    adjustmentType: "DECREMENT",
    quantity: 8,
    reason: "AUDIT_FIX",
    idempotencyKey: key
  };

  await request.post("/api/v1/production-ledger/adjustments").set("Authorization", `Bearer ${token}`).send(payload);
  await request.post("/api/v1/production-ledger/adjustments").set("Authorization", `Bearer ${token}`).send(payload);
  await request.post("/api/v1/production-ledger/adjustments").set("Authorization", `Bearer ${token}`).send(payload);

  const adjustments = await prisma.finishedGoodsAdjustment.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(adjustments.length, 1);
  const ledgerCount = await prisma.productionLedger.count({ where: { tenantId, referenceType: "ADJUSTMENT", referenceId: adjustments[0].id } });
  assert.equal(ledgerCount, 1);

  const stock = await prisma.finishedGoodsStock.findUniqueOrThrow({ where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } } });
  assert.equal(String(stock.availableQuantity), "42");
});
