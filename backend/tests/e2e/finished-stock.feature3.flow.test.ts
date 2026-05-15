import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function seed(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({
    data: { tenantId, name: `E2E FG Plant ${Date.now()}-${Math.random()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `E2E FG Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({
    data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 100, damagedQuantity: 0 }
  });
  return { plant, brick };
}

test("e2e: damage replay with same idempotency key is duplicate-safe and immutable", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick } = await seed(tenantId, userId);

  const key = `e2e-fg-replay-${Date.now()}`;
  const payload = { plantId: plant.id, brickSizeId: brick.id, quantity: 7, reason: "QUALITY_REJECT", idempotencyKey: key };
  const first = await request.post("/api/v1/damaged-bricks").set("Authorization", `Bearer ${token}`).send(payload);
  const replay = await request.post("/api/v1/damaged-bricks").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(first.status, 201);
  assert.equal(replay.status, 200);

  const damageRows = await prisma.damagedBrick.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(damageRows.length, 1);
  const stock = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } }
  });
  assert.equal(String(stock.availableQuantity), "93");
  assert.equal(String(stock.damagedQuantity), "7");
  const ledgers = await prisma.productionLedger.findMany({ where: { tenantId, referenceId: damageRows[0].id, ledgerType: "DAMAGE_OUT" } });
  assert.equal(ledgers.length, 1);
});

test("e2e: repeated reconnect replay attempts remain duplicate-safe for damage entries", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick } = await seed(tenantId, userId);

  const key = `e2e-fg-clean-${Date.now()}`;
  const payload = { plantId: plant.id, brickSizeId: brick.id, quantity: 3, reason: "HANDLING_DAMAGE", idempotencyKey: key };
  await request.post("/api/v1/damaged-bricks").set("Authorization", `Bearer ${token}`).send(payload);
  await request.post("/api/v1/damaged-bricks").set("Authorization", `Bearer ${token}`).send(payload);
  await request.post("/api/v1/damaged-bricks").set("Authorization", `Bearer ${token}`).send(payload);

  const rows = await prisma.damagedBrick.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(rows.length, 1);
  const stock = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } }
  });
  assert.equal(String(stock.availableQuantity), "97");
  assert.equal(String(stock.damagedQuantity), "3");
  assert.equal(await prisma.productionLedger.count({ where: { tenantId, referenceId: rows[0].id, ledgerType: "DAMAGE_OUT" } }), 1);
});

