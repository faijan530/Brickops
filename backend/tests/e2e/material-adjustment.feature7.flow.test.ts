import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function seed(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({
    data: { tenantId, name: `E2E-ADJ-P-${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const unit = await prisma.unit.create({
    data: { tenantId, name: `E2E-ADJ-U-${Date.now()}`, code: `EA${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" }
  });
  const material = await prisma.materialType.create({
    data: { tenantId, name: `E2E-ADJ-M-${Date.now()}`, unitId: unit.id, status: "ACTIVE" }
  });
  return { plant, unit, material };
}

test("e2e: material adjustment replay is idempotent and immutable", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, material, unit } = await seed(tenantId, userId);
  await prisma.materialStock.upsert({
    where: { tenantId_plantId_materialId: { tenantId, plantId: plant.id, materialId: material.id } },
    update: { currentQuantity: 1, unitId: unit.id },
    create: { tenantId, plantId: plant.id, materialId: material.id, unitId: unit.id, currentQuantity: 1 }
  });

  const key = `e2e-adj-replay-${Date.now()}`;
  const payload = {
    plantId: plant.id,
    materialId: material.id,
    adjustmentType: "INCREMENT",
    quantity: 2,
    reason: "physical mismatch",
    notes: "cycle count",
    idempotencyKey: key
  };
  const first = await request.post("/api/v1/material-adjustments").set("Authorization", `Bearer ${token}`).send(payload);
  const replay = await request.post("/api/v1/material-adjustments").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(first.status, 201);
  assert.equal(replay.status, 200);

  const adjustments = await prisma.materialAdjustment.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(adjustments.length, 1);
  const ledgerRows = await prisma.materialStockLedger.findMany({
    where: { tenantId, plantId: plant.id, materialId: material.id, referenceType: "ADJUSTMENT", referenceId: adjustments[0].id }
  });
  assert.equal(ledgerRows.length, 1);
});

test("e2e: material adjustment enforces RBAC and blocks negative stock", async () => {
  const { request, tenantId, userId, mobile } = await registerTenant();
  const { plant, material, unit } = await seed(tenantId, userId);
  await prisma.materialStock.upsert({
    where: { tenantId_plantId_materialId: { tenantId, plantId: plant.id, materialId: material.id } },
    update: { currentQuantity: 2, unitId: unit.id },
    create: { tenantId, plantId: plant.id, materialId: material.id, unitId: unit.id, currentQuantity: 2 }
  });

  const owner = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { roleId: true } });
  const restrictedRole = await prisma.role.create({
    data: {
      tenantId,
      name: `Restricted-Adj-${Date.now()}`,
      permissions: {}
    }
  });
  await prisma.user.update({ where: { id: userId }, data: { roleId: restrictedRole.id } });
  const relogin = await request.post("/api/v1/auth/login").send({ identifier: mobile, password: "Password@123" });
  assert.equal(relogin.status, 200);
  const restrictedToken = relogin.body.data.accessToken as string;

  const denied = await request.post("/api/v1/material-adjustments").set("Authorization", `Bearer ${restrictedToken}`).send({
    plantId: plant.id,
    materialId: material.id,
    adjustmentType: "INCREMENT",
    quantity: 1,
    reason: "wastage"
  });
  assert.equal(denied.status, 403);

  // Restore the original owner role and authenticate again. Reusing the pre-mutation
  // token would correctly fail the JWT role-consistency check before reaching stock validation.
  await prisma.user.update({ where: { id: userId }, data: { roleId: owner.roleId } });
  const ownerRelogin = await request.post("/api/v1/auth/login").send({ identifier: mobile, password: "Password@123" });
  assert.equal(ownerRelogin.status, 200);
  const freshOwnerToken = ownerRelogin.body.data.accessToken as string;

  const negative = await request.post("/api/v1/material-adjustments").set("Authorization", `Bearer ${freshOwnerToken}`).send({
    plantId: plant.id,
    materialId: material.id,
    adjustmentType: "DECREMENT",
    quantity: 5,
    reason: "damage",
    idempotencyKey: `e2e-adj-neg-${Date.now()}`
  });
  assert.equal(negative.status, 400);
});