import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function seed(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({
    data: { tenantId, name: `E2E Prod Plant ${Date.now()}-${Math.random()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const unit = await prisma.unit.create({ data: { tenantId, name: `Kg ${Date.now()}`, code: `KG${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" } });
  const material = await prisma.materialType.create({ data: { tenantId, name: `Soil ${Date.now()}`, unitId: unit.id, status: "ACTIVE" } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `E2E Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.materialStock.create({
    data: { tenantId, plantId: plant.id, materialId: material.id, unitId: unit.id, currentQuantity: 40 }
  });
  return { plant, unit, material, brick };
}

test("e2e: offline replay with same idempotency key is duplicate-safe and immutable", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await seed(tenantId, userId);

  const key = `e2e-prod-replay-${Date.now()}`;
  const payload = {
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    idempotencyKey: key,
    materialConsumptions: [{ materialId: material.id, unitId: unit.id, quantityConsumed: 10 }]
  };

  const first = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send(payload);
  const replay = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(first.status, 201);
  assert.equal(replay.status, 200);

  const productions = await prisma.production.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(productions.length, 1);

  const materialRows = await prisma.materialStockLedger.findMany({ where: { tenantId, referenceId: productions[0].id, ledgerType: "PRODUCTION_OUT" } });
  const finishedRows = await prisma.productionLedger.findMany({ where: { tenantId, referenceId: productions[0].id, ledgerType: "PRODUCTION_IN" } });
  assert.equal(materialRows.length, 1);
  assert.equal(finishedRows.length, 1);
});

test("e2e: failed replay preserves queue-retry semantics by not mutating any production records", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await seed(tenantId, userId);

  const before = {
    production: await prisma.production.count({ where: { tenantId } }),
    materialLedger: await prisma.materialStockLedger.count({ where: { tenantId } }),
    productionLedger: await prisma.productionLedger.count({ where: { tenantId } }),
    finishedStock: await prisma.finishedGoodsStock.count({ where: { tenantId } })
  };

  const failed = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    idempotencyKey: `e2e-prod-fail-${Date.now()}`,
    materialConsumptions: [{ materialId: material.id, unitId: unit.id, quantityConsumed: 999 }]
  });
  assert.equal(failed.status, 400);

  const after = {
    production: await prisma.production.count({ where: { tenantId } }),
    materialLedger: await prisma.materialStockLedger.count({ where: { tenantId } }),
    productionLedger: await prisma.productionLedger.count({ where: { tenantId } }),
    finishedStock: await prisma.finishedGoodsStock.count({ where: { tenantId } })
  };
  assert.deepEqual(after, before);
});

test("e2e: successful replay cleanup leaves no duplicate side effects across repeated reconnect sync attempts", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await seed(tenantId, userId);

  const key = `e2e-prod-clean-${Date.now()}`;
  const payload = {
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 50,
    idempotencyKey: key,
    materialConsumptions: [{ materialId: material.id, unitId: unit.id, quantityConsumed: 5 }]
  };

  await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send(payload);
  await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send(payload);
  await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send(payload);

  const rows = await prisma.production.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(rows.length, 1);
  const productionId = rows[0].id;

  assert.equal(await prisma.materialStockLedger.count({ where: { tenantId, referenceId: productionId, ledgerType: "PRODUCTION_OUT" } }), 1);
  assert.equal(await prisma.productionLedger.count({ where: { tenantId, referenceId: productionId, ledgerType: "PRODUCTION_IN" } }), 1);
});

test("e2e: manual override metadata persists and is visible in production detail", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await seed(tenantId, userId);

  const created = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    idempotencyKey: `e2e-ovr-${Date.now()}`,
    materialConsumptions: [
      {
        materialId: material.id,
        unitId: unit.id,
        calculatedQuantity: 10,
        quantityConsumed: 12,
        isOverridden: true,
        overrideReason: "Moisture variance"
      }
    ]
  });
  assert.equal(created.status, 201);

  const detail = await request.get(`/api/v1/productions/${created.body.data.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.materialConsumptions[0].isOverridden, true);
  assert.equal(detail.body.data.materialConsumptions[0].overrideReason, "Moisture variance");
  assert.equal(detail.body.data.materialConsumptions[0].overrideActorId, userId);
  assert.ok(detail.body.data.materialConsumptions[0].overrideTimestamp);
});
