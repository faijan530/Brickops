import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function seedFinishedStock(tenantId: string, userId: string) {
  const allowed = await prisma.plant.create({
    data: { tenantId, name: `FG Allowed ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  const denied = await prisma.plant.create({
    data: { tenantId, name: `FG Denied ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: allowed.id, isActive: true } });

  const brickA = await prisma.brickSize.create({ data: { tenantId, name: `FG-A-${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const brickB = await prisma.brickSize.create({ data: { tenantId, name: `FG-B-${Date.now()}`, sizeLabel: "6x9", status: "ACTIVE" } });

  await prisma.finishedGoodsStock.create({
    data: { tenantId, plantId: allowed.id, brickSizeId: brickA.id, availableQuantity: 500, damagedQuantity: 20 }
  });
  await prisma.finishedGoodsStock.create({
    data: { tenantId, plantId: allowed.id, brickSizeId: brickB.id, availableQuantity: 300, damagedQuantity: 5 }
  });
  await prisma.finishedGoodsStock.create({
    data: { tenantId, plantId: denied.id, brickSizeId: brickA.id, availableQuantity: 999, damagedQuantity: 99 }
  });

  await prisma.productionLedger.create({
    data: {
      tenantId,
      plantId: allowed.id,
      brickSizeId: brickA.id,
      ledgerType: "PRODUCTION_IN",
      referenceType: "PRODUCTION",
      referenceId: null,
      quantity: 100,
      balanceAfter: 500,
      createdBy: userId
    }
  });
  await prisma.productionLedger.create({
    data: {
      tenantId,
      plantId: denied.id,
      brickSizeId: brickA.id,
      ledgerType: "PRODUCTION_IN",
      referenceType: "PRODUCTION",
      referenceId: null,
      quantity: 100,
      balanceAfter: 999,
      createdBy: userId
    }
  });

  return { allowed, denied, brickA, brickB };
}

test("integration: finished stock reads are plant-scoped by membership", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { allowed, denied } = await seedFinishedStock(tenantId, userId);

  const listAll = await request.get("/api/v1/finished-stock").set("Authorization", `Bearer ${token}`);
  assert.equal(listAll.status, 200);
  assert.ok(listAll.body.data.every((row: { plantId: string }) => row.plantId === allowed.id));

  const deniedList = await request.get(`/api/v1/finished-stock?plantId=${denied.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(deniedList.status, 403);

  const summary = await request.get("/api/v1/finished-stock/summary").set("Authorization", `Bearer ${token}`);
  assert.equal(summary.status, 200);
  const availableTotal = summary.body.data.reduce((acc: number, row: any) => acc + Number(row._sum.availableQuantity ?? 0), 0);
  assert.equal(availableTotal, 800);
});

test("integration: production ledger reads are plant-scoped by membership", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { allowed, denied } = await seedFinishedStock(tenantId, userId);

  const listAll = await request.get("/api/v1/production-ledger").set("Authorization", `Bearer ${token}`);
  assert.equal(listAll.status, 200);
  assert.ok(listAll.body.data.every((row: { plantId: string }) => row.plantId === allowed.id));

  const deniedList = await request.get(`/api/v1/production-ledger?plantId=${denied.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(deniedList.status, 403);
});

test("integration: finished stock list supports pagination and search filters", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { allowed, brickA } = await seedFinishedStock(tenantId, userId);

  const page1 = await request.get(`/api/v1/finished-stock?plantId=${allowed.id}&page=1&pageSize=1`).set("Authorization", `Bearer ${token}`);
  const page2 = await request.get(`/api/v1/finished-stock?plantId=${allowed.id}&page=2&pageSize=1`).set("Authorization", `Bearer ${token}`);
  assert.equal(page1.status, 200);
  assert.equal(page2.status, 200);
  assert.equal(page1.body.data.length, 1);
  assert.equal(page2.body.data.length, 1);

  const byBrick = await request.get(`/api/v1/finished-stock?brickSizeId=${brickA.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(byBrick.status, 200);
  assert.ok(byBrick.body.data.every((row: { brickSizeId: string }) => row.brickSizeId === brickA.id));

  const search = await request.get(`/api/v1/finished-stock?search=${encodeURIComponent("FG-A-")}`).set("Authorization", `Bearer ${token}`);
  assert.equal(search.status, 200);
  assert.ok(search.body.data.length >= 1);
});

test("integration: concurrent damage entries prevent race-to-negative and keep ledger consistent", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const plant = await prisma.plant.create({
    data: { tenantId, name: `Damage Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Damage Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({
    data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 10, damagedQuantity: 0 }
  });

  const payload = (idempotencyKey: string) => ({
    plantId: plant.id,
    brickSizeId: brick.id,
    quantity: 10,
    reason: "QUALITY_REJECT",
    idempotencyKey
  });
  const [r1, r2] = await Promise.all([
    request.post("/api/v1/damaged-bricks").set("Authorization", `Bearer ${token}`).send(payload(`fg-dmg-${Date.now()}-1`)),
    request.post("/api/v1/damaged-bricks").set("Authorization", `Bearer ${token}`).send(payload(`fg-dmg-${Date.now()}-2`))
  ]);

  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 400]);

  const stock = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } }
  });
  assert.equal(String(stock.availableQuantity), "0");
  assert.equal(String(stock.damagedQuantity), "10");

  const damageRows = await prisma.damagedBrick.count({ where: { tenantId, plantId: plant.id, brickSizeId: brick.id } });
  const ledgerRows = await prisma.productionLedger.count({ where: { tenantId, plantId: plant.id, brickSizeId: brick.id, ledgerType: "DAMAGE_OUT" } });
  assert.equal(damageRows, 1);
  assert.equal(ledgerRows, 1);
});

test("integration: damage idempotent replay prevents duplicate stock mutation and duplicate ledger", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const plant = await prisma.plant.create({
    data: { tenantId, name: `Replay Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Replay Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({
    data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 50, damagedQuantity: 0 }
  });

  const key = `fg-dmg-replay-${Date.now()}`;
  const payload = { plantId: plant.id, brickSizeId: brick.id, quantity: 5, reason: "QUALITY_REJECT", idempotencyKey: key };
  const first = await request.post("/api/v1/damaged-bricks").set("Authorization", `Bearer ${token}`).send(payload);
  const replay = await request.post("/api/v1/damaged-bricks").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(first.status, 201);
  assert.equal(replay.status, 200);

  const stock = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } }
  });
  assert.equal(String(stock.availableQuantity), "45");
  assert.equal(String(stock.damagedQuantity), "5");

  const damage = await prisma.damagedBrick.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(damage.length, 1);
  const ledgers = await prisma.productionLedger.findMany({ where: { tenantId, referenceId: damage[0].id, ledgerType: "DAMAGE_OUT" } });
  assert.equal(ledgers.length, 1);
});

