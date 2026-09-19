import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { formatDashboardLocalDate } from "../../src/modules/dashboard/utils/dashboard-period";
import { hashPassword } from "../../src/modules/auth/utils/password";
import { randomMobile, registerTenant } from "../helpers/vendor-test.utils";

async function seedProductionFoundation(owner: Awaited<ReturnType<typeof registerTenant>>, suffix: string) {
  const plant = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `D08 Plant ${suffix} ${Date.now()}`,
      address: "Industrial Area",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const unit = await prisma.unit.create({
    data: {
      tenantId: owner.tenantId,
      name: `D08 Kg ${suffix} ${Date.now()}`,
      code: `D08K${Math.floor(Math.random() * 999999)}`,
      status: "ACTIVE"
    }
  });
  const material = await prisma.materialType.create({
    data: {
      tenantId: owner.tenantId,
      name: `D08 Clay ${suffix} ${Date.now()}`,
      unitId: unit.id,
      status: "ACTIVE"
    }
  });
  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `D08 Brick ${suffix} ${Date.now()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });
  const vendor = await prisma.vendor.create({
    data: {
      tenantId: owner.tenantId,
      name: `D08 Vendor ${suffix} ${Date.now()}`,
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
      quantity: 200,
      rate: 10,
      transportCost: 0,
      paymentStatus: "DUE",
      paidAmount: 0,
      purchaseDate: new Date().toISOString(),
      idempotencyKey: `d08-purchase-${suffix}-${Date.now()}`,
      useAdvance: false
    });
  assert.equal(purchase.status, 201, JSON.stringify(purchase.body));

  const recipeResponse = await owner.request
    .post("/api/v1/production-recipes")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      name: `D08 Recipe ${suffix} ${Date.now()}`,
      brickSizeId: brick.id,
      isDefault: true,
      isActive: true,
      idempotencyKey: `d08-recipe-${suffix}-${Date.now()}`,
      materials: [{
        materialId: material.id,
        unitId: unit.id,
        consumptionPerUnit: 0.1
      }]
    });
  assert.equal(recipeResponse.status, 201, JSON.stringify(recipeResponse.body));
  const recipe = recipeResponse.body.data;

  const machineResponse = await owner.request
    .post("/api/v1/production-masters/machines")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: plant.id,
      name: `D08 Press ${suffix}`,
      code: `D08-${suffix.toUpperCase()}`
    });
  assert.equal(machineResponse.status, 201, JSON.stringify(machineResponse.body));

  const shiftResponse = await owner.request
    .post("/api/v1/production-masters/shifts")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: plant.id,
      name: `D08 Day Shift ${suffix}`,
      startTime: "06:00",
      endTime: "14:00"
    });
  assert.equal(shiftResponse.status, 201, JSON.stringify(shiftResponse.body));

  const supervisorRole = await prisma.role.findFirstOrThrow({
    where: { tenantId: owner.tenantId, name: "Supervisor" }
  });
  const supervisor = await prisma.user.create({
    data: {
      tenantId: owner.tenantId,
      fullName: `D08 Supervisor ${suffix}`,
      mobile: randomMobile(),
      passwordHash: await hashPassword("Password@123"),
      roleId: supervisorRole.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({
    data: {
      tenantId: owner.tenantId,
      userId: supervisor.id,
      plantId: plant.id,
      isActive: true
    }
  });

  return {
    plant,
    unit,
    material,
    brick,
    recipe,
    machine: machineResponse.body.data,
    shift: shiftResponse.body.data,
    supervisor
  };
}

async function createProduction(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  foundation: Awaited<ReturnType<typeof seedProductionFoundation>>,
  input: {
    suffix: string;
    quantityProduced: number;
    calculated: number;
    actual: number;
    override?: boolean;
  }
) {
  const response = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: foundation.plant.id,
      brickSizeId: foundation.brick.id,
      productionDate: new Date().toISOString(),
      shift: foundation.shift.name,
      machineId: foundation.machine.id,
      shiftId: foundation.shift.id,
      supervisorUserId: foundation.supervisor.id,
      plannedQuantity: input.quantityProduced + 20,
      quantityProduced: input.quantityProduced,
      recipeId: foundation.recipe.id,
      recipeName: foundation.recipe.name,
      recipeVersion: foundation.recipe.version,
      idempotencyKey: `d08-production-${input.suffix}-${Date.now()}`,
      materialConsumptions: [{
        materialId: foundation.material.id,
        unitId: foundation.unit.id,
        quantityConsumed: input.actual,
        calculatedQuantity: input.calculated,
        isOverridden: input.override ?? input.actual !== input.calculated,
        overrideReason:
          input.override ?? input.actual !== input.calculated
            ? "D08 approved material variance"
            : undefined
      }]
    });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data;
}

test("integration: D08 full production lifecycle through direct cost, variance and exact reversal", async () => {
  const owner = await registerTenant();
  const ctx = await seedProductionFoundation(owner, "success");

  const auto = await owner.request
    .post("/api/v1/auto-consumption/calculate")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      brickSizeId: ctx.brick.id,
      quantityProduced: 100,
      recipeId: ctx.recipe.id
    });
  assert.equal(auto.status, 200, JSON.stringify(auto.body));
  assert.equal(auto.body.data.recipe.id, ctx.recipe.id);
  assert.equal(auto.body.data.materialConsumptions.length, 1);
  assert.equal(Number(auto.body.data.materialConsumptions[0].calculatedQuantity), 10);

  const production = await createProduction(owner, ctx, {
    suffix: "success",
    quantityProduced: 100,
    calculated: 10,
    actual: 12,
    override: true
  });

  assert.equal(production.machineId, ctx.machine.id);
  assert.equal(production.shiftId, ctx.shift.id);
  assert.equal(production.supervisorUserId, ctx.supervisor.id);
  assert.equal(Number(production.plannedQuantity), 120);

  const rawStock = await prisma.materialStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_materialId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        materialId: ctx.material.id
      }
    }
  });
  const finishedStock = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_brickSizeId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        brickSizeId: ctx.brick.id
      }
    }
  });
  assert.equal(Number(rawStock.currentQuantity), 188);
  assert.equal(Number(finishedStock.availableQuantity), 100);

  const productionOut = await prisma.materialStockLedger.findMany({
    where: {
      tenantId: owner.tenantId,
      referenceId: production.id,
      ledgerType: "PRODUCTION_OUT"
    }
  });
  assert.equal(productionOut.length, 1);
  assert.equal(Number(productionOut[0].quantity), 12);

  const productionIn = await prisma.productionLedger.findMany({
    where: {
      tenantId: owner.tenantId,
      referenceId: production.id,
      ledgerType: "PRODUCTION_IN"
    }
  });
  assert.equal(productionIn.length, 1);
  assert.equal(Number(productionIn[0].quantity), 100);

  const costSnapshot = await prisma.productionCostSnapshot.findUniqueOrThrow({
    where: { productionId: production.id }
  });
  assert.equal(Number(costSnapshot.totalMaterialCost), 120);
  assert.equal(Number(costSnapshot.costPerBrick), 1.2);
  assert.equal(costSnapshot.calculationVersion, 2);

  const category = await owner.request
    .post("/api/v1/labour-categories")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ name: `D08 Production Labour ${Date.now()}` });
  assert.equal(category.status, 201, JSON.stringify(category.body));

  const labour = await owner.request
    .post("/api/v1/labour/master")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: ctx.plant.id,
      name: `D08 Worker ${Date.now()}`,
      defaultDailyRate: 500,
      openingBalance: 0
    });
  assert.equal(labour.status, 201, JSON.stringify(labour.body));

  const work = await owner.request
    .post("/api/v1/labour/work")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: ctx.plant.id,
      labourId: labour.body.data.labour.id,
      productionId: production.id,
      categoryId: category.body.data.id,
      workDate: new Date().toISOString().slice(0, 10),
      workType: "FULL_DAY",
      rate: 500,
      calculatedAmount: 500,
      finalAmount: 500,
      idempotencyKey: `d08-work-${Date.now()}`
    });
  assert.equal(work.status, 201, JSON.stringify(work.body));

  const directCost = await owner.request
    .get(`/api/v1/productions/${production.id}/cost`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(directCost.status, 200, JSON.stringify(directCost.body));
  assert.equal(Number(directCost.body.data.totalMaterialCost), 120);
  assert.equal(Number(directCost.body.data.labourCost), 500);
  assert.equal(Number(directCost.body.data.totalDirectCost), 620);
  assert.equal(Number(directCost.body.data.costPerBrick), 6.2);

  const today = formatDashboardLocalDate(new Date());
  const variance = await owner.request
    .get("/api/v1/production-reports/variance")
    .query({
      period: "CUSTOM",
      dateFrom: today,
      dateTo: today,
      plantId: ctx.plant.id,
      machineId: ctx.machine.id,
      shiftId: ctx.shift.id,
      supervisorUserId: ctx.supervisor.id
    })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(variance.status, 200, JSON.stringify(variance.body));
  assert.equal(variance.body.data.summary.productionCount, 1);
  assert.equal(variance.body.data.rows.length, 1);
  assert.equal(Number(variance.body.data.rows[0].standardQuantity), 10);
  assert.equal(Number(variance.body.data.rows[0].comparableActualQuantity), 12);
  assert.equal(Number(variance.body.data.rows[0].varianceQuantity), 2);
  assert.equal(Number(variance.body.data.rows[0].variancePct), 20);

  const reverseKey = `d08-reversal-${Date.now()}`;
  const reversal = await owner.request
    .post(`/api/v1/productions/${production.id}/reverse`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      reason: "D08 certification correction",
      idempotencyKey: reverseKey
    });
  assert.equal(reversal.status, 200, JSON.stringify(reversal.body));
  assert.equal(reversal.body.data.production.status, "REVERSED");

  const restoredRaw = await prisma.materialStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_materialId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        materialId: ctx.material.id
      }
    }
  });
  const restoredFinished = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_brickSizeId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        brickSizeId: ctx.brick.id
      }
    }
  });
  assert.equal(Number(restoredRaw.currentQuantity), 200);
  assert.equal(Number(restoredFinished.availableQuantity), 0);

  const valuation = await prisma.$queryRaw<Array<{ inventoryValue: unknown; averageUnitCost: unknown }>>`
    SELECT "inventoryValue", "averageUnitCost"
    FROM "MaterialInventoryValuation"
    WHERE "tenantId" = ${owner.tenantId}::uuid
      AND "plantId" = ${ctx.plant.id}::uuid
      AND "materialId" = ${ctx.material.id}::uuid
    LIMIT 1
  `;
  assert.equal(valuation.length, 1);
  assert.equal(Number(valuation[0].inventoryValue), 2000);
  assert.equal(Number(valuation[0].averageUnitCost), 10);

  assert.equal(
    await prisma.materialStockLedger.count({
      where: {
        tenantId: owner.tenantId,
        referenceId: production.id,
        ledgerType: "PRODUCTION_REVERSAL_IN"
      }
    }),
    1
  );
  assert.equal(
    await prisma.productionLedger.count({
      where: {
        tenantId: owner.tenantId,
        referenceId: production.id,
        ledgerType: "PRODUCTION_REVERSAL"
      }
    }),
    1
  );

  const audit = await prisma.auditLog.findFirst({
    where: {
      tenantId: owner.tenantId,
      entityType: "production",
      entityId: production.id,
      action: "PRODUCTION_REVERSED"
    }
  });
  assert.ok(audit);

  assert.equal(
    await prisma.notificationOutbox.count({
      where: {
        tenantId: owner.tenantId,
        aggregateId: production.id,
        eventCode: "PRODUCTION_REVERSED"
      }
    }),
    1
  );

  const postReverseVariance = await owner.request
    .get("/api/v1/production-reports/variance")
    .query({
      period: "CUSTOM",
      dateFrom: today,
      dateTo: today,
      plantId: ctx.plant.id
    })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(postReverseVariance.status, 200, JSON.stringify(postReverseVariance.body));
  assert.equal(postReverseVariance.body.data.summary.productionCount, 0);
});

test("integration: D08 downstream sale conflict leaves production stock and ledgers unchanged", async () => {
  const owner = await registerTenant();
  const ctx = await seedProductionFoundation(owner, "conflict");

  const production = await createProduction(owner, ctx, {
    suffix: "conflict",
    quantityProduced: 50,
    calculated: 5,
    actual: 5
  });

  const customer = await prisma.customer.create({
    data: {
      tenantId: owner.tenantId,
      name: `D08 Customer ${Date.now()}`,
      mobile: randomMobile(),
      status: "ACTIVE"
    }
  });
  const sale = await owner.request
    .post("/api/v1/sales")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: ctx.plant.id,
      customerId: customer.id,
      salesDate: new Date().toISOString(),
      idempotencyKey: `d08-sale-${Date.now()}`,
      invoiceType: "NON_GST",
      receivedAmount: 0,
      transportCharge: 0,
      items: [{
        brickSizeId: ctx.brick.id,
        quantity: 1,
        rate: 1
      }]
    });
  assert.equal(sale.status, 201, JSON.stringify(sale.body));

  const rawBefore = await prisma.materialStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_materialId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        materialId: ctx.material.id
      }
    }
  });
  const finishedBefore = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_brickSizeId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        brickSizeId: ctx.brick.id
      }
    }
  });
  const materialReversalLedgersBefore = await prisma.materialStockLedger.count({
    where: {
      tenantId: owner.tenantId,
      referenceId: production.id,
      ledgerType: "PRODUCTION_REVERSAL_IN"
    }
  });
  const productionReversalLedgersBefore = await prisma.productionLedger.count({
    where: {
      tenantId: owner.tenantId,
      referenceId: production.id,
      ledgerType: "PRODUCTION_REVERSAL"
    }
  });

  const failed = await owner.request
    .post(`/api/v1/productions/${production.id}/reverse`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      reason: "D08 should conflict after sale",
      idempotencyKey: `d08-conflict-reverse-${Date.now()}`
    });
  assert.equal(failed.status, 409, JSON.stringify(failed.body));
  assert.equal(failed.body.error.code, "PRODUCTION_REVERSAL_STOCK_CONFLICT");

  const rawAfter = await prisma.materialStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_materialId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        materialId: ctx.material.id
      }
    }
  });
  const finishedAfter = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_brickSizeId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        brickSizeId: ctx.brick.id
      }
    }
  });
  const persisted = await prisma.production.findUniqueOrThrow({
    where: { id: production.id }
  });

  assert.equal(String(rawAfter.currentQuantity), String(rawBefore.currentQuantity));
  assert.equal(String(finishedAfter.availableQuantity), String(finishedBefore.availableQuantity));
  assert.equal(persisted.status, "POSTED");
  assert.equal(
    await prisma.materialStockLedger.count({
      where: {
        tenantId: owner.tenantId,
        referenceId: production.id,
        ledgerType: "PRODUCTION_REVERSAL_IN"
      }
    }),
    materialReversalLedgersBefore
  );
  assert.equal(
    await prisma.productionLedger.count({
      where: {
        tenantId: owner.tenantId,
        referenceId: production.id,
        ledgerType: "PRODUCTION_REVERSAL"
      }
    }),
    productionReversalLedgersBefore
  );

  const conflictAudit = await prisma.auditLog.findFirst({
    where: {
      tenantId: owner.tenantId,
      entityType: "production",
      entityId: production.id,
      action: "PRODUCTION_REVERSED"
    }
  });
  assert.equal(conflictAudit, null);
});
