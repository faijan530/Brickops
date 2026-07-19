import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function seedLedger(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({
    data: { tenantId, name: `Ledger Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Ledger Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 100, damagedQuantity: 0 } });

  const createdAt = new Date();
  const tail = Math.floor(Math.random() * 1e15).toString(16).padStart(11, "0").substring(0, 11);
  const lowId = `00000000-0000-4000-8000-${tail}1`;
  const highId = `00000000-0000-4000-8000-${tail}2`;

  await prisma.productionLedger.create({
    data: {
      id: lowId,
      tenantId,
      plantId: plant.id,
      brickSizeId: brick.id,
      ledgerType: "PRODUCTION_IN",
      referenceType: "PRODUCTION",
      referenceId: "11111111-1111-4111-8111-111111111111",
      quantity: 10,
      balanceAfter: 10,
      notes: "first same-ts",
      createdBy: userId,
      createdAt
    }
  });
  await prisma.productionLedger.create({
    data: {
      id: highId,
      tenantId,
      plantId: plant.id,
      brickSizeId: brick.id,
      ledgerType: "DAMAGE_OUT",
      referenceType: "DAMAGE",
      referenceId: "22222222-2222-4222-8222-222222222222",
      quantity: 3,
      balanceAfter: 7,
      notes: "second same-ts",
      createdBy: userId,
      createdAt
    }
  });

  return { plant, brick, lowId, highId };
}

test("integration: production ledger deterministic ordering uses createdAt desc then id desc", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { lowId, highId } = await seedLedger(tenantId, userId);

  const res = await request.get("/api/v1/production-ledger?page=1&pageSize=2").set("Authorization", `Bearer ${token}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.data[0].id, highId);
  assert.equal(res.body.data[1].id, lowId);
});

test("integration: production ledger supports movement filter and search with stable pagination", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick } = await seedLedger(tenantId, userId);

  const filtered = await request
    .get(`/api/v1/production-ledger?plantId=${plant.id}&ledgerType=DAMAGE_OUT&page=1&pageSize=20`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(filtered.status, 200);
  assert.ok(filtered.body.data.every((row: { ledgerType: string }) => row.ledgerType === "DAMAGE_OUT"));

  const searchBrick = await request
    .get(`/api/v1/production-ledger?search=${encodeURIComponent(brick.name)}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(searchBrick.status, 200);
  assert.ok(searchBrick.body.data.length >= 2);

  const searchActor = await request
    .get(`/api/v1/production-ledger?search=${encodeURIComponent("Vendor Test Owner")}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(searchActor.status, 200);
  assert.ok(searchActor.body.data.length >= 2);

  const p1 = await request.get(`/api/v1/production-ledger?page=1&pageSize=1`).set("Authorization", `Bearer ${token}`);
  const p2 = await request.get(`/api/v1/production-ledger?page=2&pageSize=1`).set("Authorization", `Bearer ${token}`);
  assert.equal(p1.status, 200);
  assert.equal(p2.status, 200);
  assert.notEqual(p1.body.data[0].id, p2.body.data[0].id);
});

test("integration: finished goods adjustment flow is atomic, replay-safe, and ledger-linked", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const plant = await prisma.plant.create({ data: { tenantId, name: `Adj Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Adj Brick ${Date.now()}`, sizeLabel: "6x9", status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 20, damagedQuantity: 0 } });

  const key = `adj-${Date.now()}`;
  const payload = {
    plantId: plant.id,
    brickSizeId: brick.id,
    adjustmentType: "DECREMENT",
    quantity: 5,
    reason: "MANUAL_CORRECTION",
    idempotencyKey: key
  };

  const first = await request.post("/api/v1/production-ledger/adjustments").set("Authorization", `Bearer ${token}`).send(payload);
  const replay = await request.post("/api/v1/production-ledger/adjustments").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(first.status, 201);
  assert.equal(replay.status, 200);

  const adjustments = await prisma.finishedGoodsAdjustment.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(adjustments.length, 1);
  const ledgers = await prisma.productionLedger.findMany({ where: { tenantId, referenceType: "ADJUSTMENT", referenceId: adjustments[0].id } });
  assert.equal(ledgers.length, 1);

  const stock = await prisma.finishedGoodsStock.findUniqueOrThrow({ where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } } });
  assert.equal(String(stock.availableQuantity), "15");

  const failed = await request
    .post("/api/v1/production-ledger/adjustments")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId: plant.id,
      brickSizeId: brick.id,
      adjustmentType: "DECREMENT",
      quantity: 999,
      reason: "INVALID",
      idempotencyKey: `${key}-fail`
    });
  assert.equal(failed.status, 400);

  const failRows = await prisma.finishedGoodsAdjustment.count({ where: { tenantId, idempotencyKey: `${key}-fail` } });
  assert.equal(failRows, 0);
});
