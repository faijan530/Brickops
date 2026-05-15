import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

test("integration: damage reason is normalized to canonical enum and OTHER requires notes", async () => {
  const { request, token, tenantId, userId } = await registerTenant();

  const plant = await prisma.plant.create({
    data: { tenantId, name: `Damage Canonical Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Damage Canonical Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 100, damagedQuantity: 0 } });

  const res = await request.post("/api/v1/damaged-bricks").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    quantity: 3,
    reason: "QUALITY_REJECT",
    idempotencyKey: `feature6-canonical-${Date.now()}`
  });

  assert.equal(res.status, 201);
  const row = await prisma.damagedBrick.findUniqueOrThrow({ where: { id: res.body.data.id } });
  assert.equal(row.reason, "PRODUCTION_DEFECT");

  const invalid = await request.post("/api/v1/damaged-bricks").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    quantity: 2,
    reason: "OTHER",
    idempotencyKey: `feature6-other-${Date.now()}`
  });
  assert.equal(invalid.status, 400);
});

test("integration: production dashboard summary is server-aggregated and plant-scoped", async () => {
  const { request, token, tenantId, userId } = await registerTenant();

  const allowed = await prisma.plant.create({
    data: { tenantId, name: `PD Allowed ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  const denied = await prisma.plant.create({
    data: { tenantId, name: `PD Denied ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: allowed.id, isActive: true } });

  const brick = await prisma.brickSize.create({ data: { tenantId, name: `PD Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });

  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: allowed.id, brickSizeId: brick.id, availableQuantity: 500, damagedQuantity: 20 } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: denied.id, brickSizeId: brick.id, availableQuantity: 999, damagedQuantity: 99 } });

  const today = new Date();
  await prisma.production.create({
    data: {
      tenantId,
      plantId: allowed.id,
      brickSizeId: brick.id,
      productionDate: today,
      quantityProduced: 120,
      idempotencyKey: `pd-prod-${Date.now()}`,
      createdBy: userId
    }
  });
  await prisma.production.create({
    data: {
      tenantId,
      plantId: denied.id,
      brickSizeId: brick.id,
      productionDate: today,
      quantityProduced: 300,
      idempotencyKey: `pd-prod-denied-${Date.now()}`,
      createdBy: userId
    }
  });

  await prisma.labourEntry.create({
    data: {
      tenantId,
      plantId: allowed.id,
      labourGroupName: "Group A",
      workerCount: 5,
      workDate: today,
      wageAmount: 2000,
      idempotencyKey: `pd-lab-${Date.now()}`,
      createdBy: userId
    }
  });

  const summary = await request
    .get("/api/v1/production-dashboard/summary?preset=TODAY")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(summary.status, 200);
  assert.equal(summary.body.data.todayProduction, "120");
  assert.equal(summary.body.data.rangeProduction.totalQuantityProduced, "120");
  assert.equal(summary.body.data.finishedStockSummary.totalAvailable, "500");
  assert.equal(summary.body.data.damagedStockSummary.totalDamaged, "20");
  assert.equal(summary.body.data.labourCostSummary.totalWageAmount, "2000");
  assert.equal(summary.body.data.rangeProduction.plantWise.length, 1);
  assert.equal(summary.body.data.rangeProduction.plantWise[0].plantId, allowed.id);

  const deniedRes = await request
    .get(`/api/v1/production-dashboard/summary?plantId=${denied.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(deniedRes.status, 403);
});
