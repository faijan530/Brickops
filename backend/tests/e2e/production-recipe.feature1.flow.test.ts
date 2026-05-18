import test from "node:test";
import assert from "node:assert/strict";
import { registerTenant } from "../helpers/vendor-test.utils";
import { prisma } from "../../src/core/prisma/client";

async function seed(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({
    data: { tenantId, name: `Recipe E2E Plant ${Date.now()}-${Math.random()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });

  const unit = await prisma.unit.create({
    data: { tenantId, name: `Unit ${Date.now()}`, code: `U${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" }
  });
  const material = await prisma.materialType.create({ data: { tenantId, name: `Mix ${Date.now()}`, unitId: unit.id, status: "ACTIVE" } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `RecipeBrick-${Date.now()}`, sizeLabel: "9-inch", status: "ACTIVE" } });
  return { plant, unit, material, brick };
}

test("e2e: recipe create -> detail -> edit -> default switch flow", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { unit, material, brick } = await seed(tenantId, userId);

  const create = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send({
    name: `Recipe-E2E-${Date.now()}`,
    brickSizeId: brick.id,
    isDefault: true,
    isActive: true,
    idempotencyKey: `recipe-e2e-create-${Date.now()}`,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.2 }]
  });
  assert.equal(create.status, 201);

  const detail = await request.get(`/api/v1/production-recipes/${create.body.data.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.materials.length, 1);

  const edit = await request.patch(`/api/v1/production-recipes/${create.body.data.id}`).set("Authorization", `Bearer ${token}`).send({
    name: `${create.body.data.name}-v2`,
    isDefault: true,
    isActive: true,
    idempotencyKey: `recipe-e2e-update-${Date.now()}`,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.23 }]
  });
  assert.equal(edit.status, 200);
  assert.equal(edit.body.data.name.endsWith("-v2"), true);

  const createSecond = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send({
    name: `Recipe-E2E-2-${Date.now()}`,
    brickSizeId: brick.id,
    isDefault: true,
    isActive: true,
    idempotencyKey: `recipe-e2e-create2-${Date.now()}`,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.3 }]
  });
  assert.equal(createSecond.status, 201);

  const defaults = await prisma.productionRecipe.findMany({ where: { tenantId, brickSizeId: brick.id, isDefault: true, deletedAt: null } });
  assert.equal(defaults.length, 1);
  assert.equal(defaults[0].id, createSecond.body.data.id);
});

