import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { formatDashboardLocalDate } from "../../src/modules/dashboard/utils/dashboard-period";
import { registerTenant } from "../helpers/vendor-test.utils";

async function setup(owner: Awaited<ReturnType<typeof registerTenant>>) {
  const plant = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `D02 Plant ${Date.now()}-${Math.random()}`,
      address: "Industrial Area",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const unit = await prisma.unit.create({
    data: {
      tenantId: owner.tenantId,
      name: `D02 Kg ${Date.now()}-${Math.random()}`,
      code: `D02KG${Math.floor(Math.random() * 999999)}`,
      status: "ACTIVE"
    }
  });
  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `D02 Brick ${Date.now()}-${Math.random()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });
  const names = ["Positive", "Negative", "Zero", "ZeroStd", "Manual"];
  const materials = [];
  for (const name of names) {
    const material = await prisma.materialType.create({
      data: {
        tenantId: owner.tenantId,
        name: `D02 ${name} ${Date.now()}-${Math.random()}`,
        unitId: unit.id,
        status: "ACTIVE"
      }
    });
    await prisma.materialStock.create({
      data: {
        tenantId: owner.tenantId,
        plantId: plant.id,
        materialId: material.id,
        unitId: unit.id,
        currentQuantity: 1000
      }
    });
    materials.push(material);
  }

  const machine = await prisma.productionMachine.create({
    data: { tenantId: owner.tenantId, plantId: plant.id, name: "D02 Machine" }
  });
  const shift = await prisma.productionShift.create({
    data: { tenantId: owner.tenantId, plantId: plant.id, name: "D02 Shift" }
  });

  return { plant, unit, brick, materials, machine, shift };
}

async function postProduction(input: {
  owner: Awaited<ReturnType<typeof registerTenant>>;
  plantId: string;
  brickSizeId: string;
  materialId: string;
  unitId: string;
  standard?: number;
  actual: number;
  key: string;
  machineId?: string;
  shiftId?: string;
  supervisorUserId?: string;
}) {
  const response = await input.owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${input.owner.token}`)
    .send({
      plantId: input.plantId,
      brickSizeId: input.brickSizeId,
      productionDate: new Date().toISOString(),
      quantityProduced: 100,
      machineId: input.machineId,
      shiftId: input.shiftId,
      supervisorUserId: input.supervisorUserId,
      idempotencyKey: input.key,
      materialConsumptions: [{
        materialId: input.materialId,
        unitId: input.unitId,
        quantityConsumed: input.actual,
        calculatedQuantity: input.standard,
        isOverridden: input.standard === undefined ? undefined : input.actual !== input.standard,
        overrideReason:
          input.standard !== undefined && input.actual !== input.standard
            ? "D02 variance test"
            : undefined
      }]
    });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data.id as string;
}

test("integration: D02 variance analytics are unit-aware, bounded, scoped and read-only", async () => {
  const owner = await registerTenant();
  const foreign = await registerTenant();
  const ctx = await setup(owner);

  const positiveId = await postProduction({
    owner,
    plantId: ctx.plant.id,
    brickSizeId: ctx.brick.id,
    materialId: ctx.materials[0].id,
    unitId: ctx.unit.id,
    standard: 10,
    actual: 12,
    key: `d02-pos-${Date.now()}`,
    machineId: ctx.machine.id,
    shiftId: ctx.shift.id,
    supervisorUserId: owner.userId
  });
  await postProduction({
    owner,
    plantId: ctx.plant.id,
    brickSizeId: ctx.brick.id,
    materialId: ctx.materials[1].id,
    unitId: ctx.unit.id,
    standard: 10,
    actual: 8,
    key: `d02-neg-${Date.now()}`
  });
  await postProduction({
    owner,
    plantId: ctx.plant.id,
    brickSizeId: ctx.brick.id,
    materialId: ctx.materials[2].id,
    unitId: ctx.unit.id,
    standard: 10,
    actual: 10,
    key: `d02-zero-${Date.now()}`
  });
  const zeroStandardProductionId = await postProduction({
    owner,
    plantId: ctx.plant.id,
    brickSizeId: ctx.brick.id,
    materialId: ctx.materials[3].id,
    unitId: ctx.unit.id,
    standard: 1,
    actual: 2,
    key: `d02-zero-std-${Date.now()}`
  });
  await postProduction({
    owner,
    plantId: ctx.plant.id,
    brickSizeId: ctx.brick.id,
    materialId: ctx.materials[4].id,
    unitId: ctx.unit.id,
    actual: 5,
    key: `d02-manual-${Date.now()}`
  });

  // Preserve a real production posting but force the historical comparison
  // standard to zero to verify divide-by-zero/N/A analytics behavior.
  await prisma.productionMaterialConsumption.updateMany({
    where: {
      productionId: zeroStandardProductionId,
      materialId: ctx.materials[3].id
    },
    data: { calculatedQuantity: 0 }
  });

  const ledgerBefore = await prisma.materialStockLedger.count({
    where: { tenantId: owner.tenantId }
  });
  const today = formatDashboardLocalDate(new Date());

  const report = await owner.request
    .get("/api/v1/production-reports/variance")
    .query({
      period: "CUSTOM",
      dateFrom: today,
      dateTo: today,
      plantId: ctx.plant.id
    })
    .set("Authorization", `Bearer ${owner.token}`);

  assert.equal(report.status, 200, JSON.stringify(report.body));
  assert.equal(report.body.data.summary.productionCount, 5);
  assert.equal(report.body.data.rows.length, 5);
  assert.equal(report.body.data.metadata.quantityAggregation, "Quantities are never summed across different units.");

  const byMaterial = new Map(report.body.data.rows.map((row: any) => [row.materialId, row]));

  const positive = byMaterial.get(ctx.materials[0].id) as any;
  assert.equal(positive.standardQuantity, "10");
  assert.equal(positive.comparableActualQuantity, "12");
  assert.equal(positive.varianceQuantity, "2");
  assert.equal(positive.variancePct, "20");
  assert.equal(positive.overrideRows, 1);

  const negative = byMaterial.get(ctx.materials[1].id) as any;
  assert.equal(negative.varianceQuantity, "-2");
  assert.equal(negative.variancePct, "-20");

  const zero = byMaterial.get(ctx.materials[2].id) as any;
  assert.equal(zero.varianceQuantity, "0");
  assert.equal(zero.variancePct, "0");

  const zeroStandard = byMaterial.get(ctx.materials[3].id) as any;
  assert.equal(zeroStandard.standardQuantity, "0");
  assert.equal(zeroStandard.varianceQuantity, "2");
  assert.equal(zeroStandard.variancePct, null);

  const manual = byMaterial.get(ctx.materials[4].id) as any;
  assert.equal(manual.standardQuantity, null);
  assert.equal(manual.comparableActualQuantity, null);
  assert.equal(manual.varianceQuantity, null);
  assert.equal(manual.variancePct, null);
  assert.equal(manual.manualActualQuantity, "5");

  assert.equal(report.body.data.summary.unitSummaries.length, 1);
  assert.equal(report.body.data.summary.unitSummaries[0].unitId, ctx.unit.id);

  const ledgerAfter = await prisma.materialStockLedger.count({
    where: { tenantId: owner.tenantId }
  });
  assert.equal(ledgerAfter, ledgerBefore, "variance report must never create stock ledger movement");

  const structuredFiltered = await owner.request
    .get("/api/v1/production-reports/variance")
    .query({
      period: "CUSTOM",
      dateFrom: today,
      dateTo: today,
      plantId: ctx.plant.id,
      machineId: ctx.machine.id,
      shiftId: ctx.shift.id,
      supervisorUserId: owner.userId
    })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(structuredFiltered.status, 200, JSON.stringify(structuredFiltered.body));
  assert.equal(structuredFiltered.body.data.summary.productionCount, 1);
  assert.equal(structuredFiltered.body.data.rows.length, 1);
  assert.equal(structuredFiltered.body.data.rows[0].materialId, ctx.materials[0].id);

  const foreignPlant = await prisma.plant.create({
    data: {
      tenantId: foreign.tenantId,
      name: `D02 Foreign Plant ${Date.now()}`,
      address: "Foreign",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const crossTenantPlant = await owner.request
    .get("/api/v1/production-reports/variance")
    .query({ period: "TODAY", plantId: foreignPlant.id })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(crossTenantPlant.status, 404, JSON.stringify(crossTenantPlant.body));
  assert.equal(crossTenantPlant.body.error.code, "PLANT_NOT_FOUND");

  const invalidRange = await owner.request
    .get("/api/v1/production-reports/variance")
    .query({
      period: "CUSTOM",
      dateFrom: "2026-09-10",
      dateTo: "2026-09-01",
      plantId: ctx.plant.id
    })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(invalidRange.status, 400, JSON.stringify(invalidRange.body));
  assert.equal(invalidRange.body.error.code, "DASHBOARD_RANGE_INVALID");

  const tooLarge = await owner.request
    .get("/api/v1/production-reports/variance")
    .query({
      period: "CUSTOM",
      dateFrom: "2025-01-01",
      dateTo: "2026-09-01",
      plantId: ctx.plant.id
    })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(tooLarge.status, 400, JSON.stringify(tooLarge.body));
  assert.equal(tooLarge.body.error.code, "DASHBOARD_RANGE_TOO_LARGE");

  const persistedPositive = await prisma.production.findUniqueOrThrow({
    where: { id: positiveId }
  });
  assert.equal(persistedPositive.machineId, ctx.machine.id);
});
