import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function setupProductionCostContext(owner: Awaited<ReturnType<typeof registerTenant>>, suffix: string) {
  const plant = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `D03 Plant ${suffix} ${Date.now()}-${Math.random()}`,
      address: "Industrial Area",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({
    data: { tenantId: owner.tenantId, userId: owner.userId, plantId: plant.id, isActive: true }
  });

  const unit = await prisma.unit.create({
    data: {
      tenantId: owner.tenantId,
      name: `D03 Kg ${suffix} ${Date.now()}`,
      code: `D03K${Math.floor(Math.random() * 999999)}`,
      status: "ACTIVE"
    }
  });
  const material = await prisma.materialType.create({
    data: {
      tenantId: owner.tenantId,
      name: `D03 Clay ${suffix} ${Date.now()}`,
      unitId: unit.id,
      status: "ACTIVE"
    }
  });
  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `D03 Brick ${suffix} ${Date.now()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });

  const vendor = await prisma.vendor.create({
    data: {
      tenantId: owner.tenantId,
      name: `D03 Vendor ${suffix} ${Date.now()}`,
      status: "ACTIVE"
    }
  });

  const purchase = await owner.request
    .post("/api/v1/material-purchases")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: plant.id,
      vendorId: vendor.id,
      materialId: material.id,
      quantity: 100,
      rate: 10,
      transportCost: 0,
      paymentStatus: "DUE",
      paidAmount: 0,
      purchaseDate: new Date().toISOString(),
      idempotencyKey: `d03-purchase-${Date.now()}-${Math.random()}`,
      useAdvance: false
    });
  assert.equal(purchase.status, 201, JSON.stringify(purchase.body));

  return { plant, unit, material, brick };
}

async function createProduction(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  ctx: Awaited<ReturnType<typeof setupProductionCostContext>>,
  suffix: string
) {
  const response = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: ctx.plant.id,
      brickSizeId: ctx.brick.id,
      productionDate: new Date().toISOString(),
      quantityProduced: 100,
      idempotencyKey: `d03-production-${suffix}-${Date.now()}-${Math.random()}`,
      materialConsumptions: [{
        materialId: ctx.material.id,
        unitId: ctx.unit.id,
        quantityConsumed: 20,
        calculatedQuantity: 20
      }]
    });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data as { id: string };
}

async function createLabourAndCategory(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  plantId: string,
  suffix: string
) {
  const categoryResponse = await owner.request
    .post("/api/v1/labour-categories")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ name: `D03 Production Labour ${suffix} ${Date.now()}` });
  assert.equal(categoryResponse.status, 201, JSON.stringify(categoryResponse.body));

  const labourResponse = await owner.request
    .post("/api/v1/labour/master")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId,
      name: `D03 Worker ${suffix} ${Date.now()}`,
      defaultDailyRate: 500,
      openingBalance: 0
    });
  assert.equal(labourResponse.status, 201, JSON.stringify(labourResponse.body));

  return {
    categoryId: categoryResponse.body.data.id as string,
    labourId: labourResponse.body.data.labour.id as string
  };
}

test("integration: D03 direct cost includes only explicit production-linked labour and remains historical", async () => {
  const owner = await registerTenant();
  const ctx = await setupProductionCostContext(owner, "A");
  const production = await createProduction(owner, ctx, "A");
  const labour = await createLabourAndCategory(owner, ctx.plant.id, "A");

  const initial = await owner.request
    .get(`/api/v1/productions/${production.id}/cost`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(initial.status, 200, JSON.stringify(initial.body));
  assert.equal(initial.body.data.calculationVersion, 2);
  assert.equal(initial.body.data.totalMaterialCost, "200");
  assert.equal(initial.body.data.labourCost, "0");
  assert.equal(initial.body.data.totalDirectCost, "200");
  assert.equal(initial.body.data.costPerBrick, "2");
  assert.equal(initial.body.data.directExpenseCost, null);

  const unlinked = await owner.request
    .post("/api/v1/labour/work")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: ctx.plant.id,
      labourId: labour.labourId,
      categoryId: labour.categoryId,
      workDate: new Date().toISOString().slice(0, 10),
      workType: "FULL_DAY",
      rate: 500,
      calculatedAmount: 500,
      finalAmount: 500,
      idempotencyKey: `d03-unlinked-${Date.now()}`
    });
  assert.equal(unlinked.status, 201, JSON.stringify(unlinked.body));

  const afterUnlinked = await prisma.productionCostSnapshot.findUniqueOrThrow({
    where: { productionId: production.id }
  });
  assert.equal(String(afterUnlinked.labourCost), "0");
  assert.equal(String(afterUnlinked.totalDirectCost), "200");

  const linked = await owner.request
    .post("/api/v1/labour/work")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: ctx.plant.id,
      labourId: labour.labourId,
      productionId: production.id,
      categoryId: labour.categoryId,
      workDate: new Date().toISOString().slice(0, 10),
      workType: "FULL_DAY",
      rate: 500,
      calculatedAmount: 500,
      finalAmount: 500,
      idempotencyKey: `d03-linked-${Date.now()}`
    });
  assert.equal(linked.status, 201, JSON.stringify(linked.body));
  const workEntryId = linked.body.data.entry.id as string;

  const afterLinked = await owner.request
    .get(`/api/v1/productions/${production.id}/cost`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(afterLinked.status, 200, JSON.stringify(afterLinked.body));
  assert.equal(afterLinked.body.data.totalMaterialCost, "200");
  assert.equal(afterLinked.body.data.labourCost, "500");
  assert.equal(afterLinked.body.data.totalDirectCost, "700");
  assert.equal(afterLinked.body.data.costPerBrick, "7");
  assert.equal(afterLinked.body.data.directExpenseCost, null);
  assert.equal(afterLinked.body.data.coverage, "MATERIAL_PLUS_LINKED_LABOUR");
  assert.ok(Array.isArray(afterLinked.body.data.labourBreakdown));
  assert.equal(afterLinked.body.data.labourBreakdown[0].workEntryId, workEntryId);
  assert.equal(afterLinked.body.data.labourBreakdown[0].amount, "500");

  // Later labour master rate changes never rewrite posted linked work cost.
  await prisma.labour.update({
    where: { id: labour.labourId },
    data: { defaultDailyRate: 9999 }
  });

  // Same-day unlinked Expense must never be inferred into Production direct cost.
  const expenseCategory = await prisma.expenseCategory.create({
    data: {
      tenantId: owner.tenantId,
      name: `D03 Unlinked Expense ${Date.now()}`,
      status: "ACTIVE"
    }
  });
  await prisma.expense.create({
    data: {
      tenantId: owner.tenantId,
      plantId: ctx.plant.id,
      categoryId: expenseCategory.id,
      amount: 1234,
      expenseDate: new Date(),
      status: "ACTIVE",
      idempotencyKey: `d03-expense-${Date.now()}`,
      createdBy: owner.userId
    }
  });

  const afterChanges = await owner.request
    .get(`/api/v1/productions/${production.id}/cost`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(afterChanges.status, 200, JSON.stringify(afterChanges.body));
  assert.equal(afterChanges.body.data.labourCost, "500");
  assert.equal(afterChanges.body.data.totalDirectCost, "700");
  assert.equal(afterChanges.body.data.directExpenseCost, null);

  const reversed = await owner.request
    .post(`/api/v1/labour/work/${workEntryId}/reverse`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ reason: "Incorrect labour allocation" });
  assert.equal(reversed.status, 200, JSON.stringify(reversed.body));

  const afterReverse = await owner.request
    .get(`/api/v1/productions/${production.id}/cost`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(afterReverse.status, 200, JSON.stringify(afterReverse.body));
  assert.equal(afterReverse.body.data.labourCost, "0");
  assert.equal(afterReverse.body.data.totalDirectCost, "200");
  assert.equal(afterReverse.body.data.costPerBrick, "2");
  assert.equal(afterReverse.body.data.labourBreakdown[0].status, "REVERSED");

  const secondReverse = await owner.request
    .post(`/api/v1/labour/work/${workEntryId}/reverse`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ reason: "Retry" });
  assert.equal(secondReverse.status, 409, JSON.stringify(secondReverse.body));

  const finalSnapshot = await prisma.productionCostSnapshot.findUniqueOrThrow({
    where: { productionId: production.id }
  });
  assert.equal(String(finalSnapshot.labourCost), "0");
  assert.equal(String(finalSnapshot.totalDirectCost), "200");
});

test("integration: D03 rejects cross-plant labour linkage and preserves the work ledger transaction", async () => {
  const owner = await registerTenant();
  const a = await setupProductionCostContext(owner, "A");
  const b = await setupProductionCostContext(owner, "B");
  const productionA = await createProduction(owner, a, "cross");
  const labourB = await createLabourAndCategory(owner, b.plant.id, "B");

  const beforeWork = await prisma.labourWorkEntry.count({ where: { tenantId: owner.tenantId } });
  const beforeLedger = await prisma.labourLedger.count({ where: { tenantId: owner.tenantId } });

  const response = await owner.request
    .post("/api/v1/labour/work")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: b.plant.id,
      labourId: labourB.labourId,
      productionId: productionA.id,
      categoryId: labourB.categoryId,
      workDate: new Date().toISOString().slice(0, 10),
      workType: "FULL_DAY",
      rate: 600,
      calculatedAmount: 600,
      finalAmount: 600,
      idempotencyKey: `d03-cross-plant-${Date.now()}`
    });

  assert.equal(response.status, 400, JSON.stringify(response.body));
  assert.equal(response.body.error.code, "LABOUR_PRODUCTION_INVALID");

  assert.equal(
    await prisma.labourWorkEntry.count({ where: { tenantId: owner.tenantId } }),
    beforeWork
  );
  assert.equal(
    await prisma.labourLedger.count({ where: { tenantId: owner.tenantId } }),
    beforeLedger
  );
});

test("integration: D03 cost endpoint has explicit legacy and zero-output policy", async () => {
  const owner = await registerTenant();
  const ctx = await setupProductionCostContext(owner, "legacy");

  const legacyProduction = await prisma.production.create({
    data: {
      tenantId: owner.tenantId,
      plantId: ctx.plant.id,
      brickSizeId: ctx.brick.id,
      productionDate: new Date(),
      quantityProduced: 100,
      idempotencyKey: `d03-legacy-${Date.now()}`,
      createdBy: owner.userId
    }
  });
  await prisma.productionCostSnapshot.create({
    data: {
      tenantId: owner.tenantId,
      productionId: legacyProduction.id,
      totalMaterialCost: 300,
      costPerBrick: 3,
      materialBreakdown: []
    }
  });

  const legacy = await owner.request
    .get(`/api/v1/productions/${legacyProduction.id}/cost`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(legacy.status, 200, JSON.stringify(legacy.body));
  assert.equal(legacy.body.data.status, "LEGACY_PARTIAL");
  assert.equal(legacy.body.data.calculationVersion, 1);
  assert.equal(legacy.body.data.coverage, "LEGACY_MATERIAL_ONLY");
  assert.equal(legacy.body.data.labourCost, null);
  assert.equal(legacy.body.data.directExpenseCost, null);
  assert.equal(legacy.body.data.totalDirectCost, "300");
  assert.equal(legacy.body.data.costPerBrick, "3");

  const zeroProduction = await prisma.production.create({
    data: {
      tenantId: owner.tenantId,
      plantId: ctx.plant.id,
      brickSizeId: ctx.brick.id,
      productionDate: new Date(),
      quantityProduced: 0,
      idempotencyKey: `d03-zero-${Date.now()}`,
      createdBy: owner.userId
    }
  });
  await prisma.productionCostSnapshot.create({
    data: {
      tenantId: owner.tenantId,
      productionId: zeroProduction.id,
      totalMaterialCost: 100,
      costPerBrick: 0,
      materialBreakdown: [],
      labourCost: 0,
      totalDirectCost: 100,
      directCostPerBrick: 0,
      calculationVersion: 2,
      costCoverage: "MATERIAL_PLUS_LINKED_LABOUR"
    }
  });

  const zero = await owner.request
    .get(`/api/v1/productions/${zeroProduction.id}/cost`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(zero.status, 200, JSON.stringify(zero.body));
  assert.equal(zero.body.data.totalDirectCost, "100");
  assert.equal(zero.body.data.costPerBrick, "0");

  const foreign = await registerTenant();
  const foreignRead = await foreign.request
    .get(`/api/v1/productions/${legacyProduction.id}/cost`)
    .set("Authorization", `Bearer ${foreign.token}`);
  assert.equal(foreignRead.status, 404, JSON.stringify(foreignRead.body));
});
