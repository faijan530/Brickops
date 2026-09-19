import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { formatDashboardLocalDate } from "../../src/modules/dashboard/utils/dashboard-period";
import { hashPassword } from "../../src/modules/auth/utils/password";
import { randomMobile, registerTenant } from "../helpers/vendor-test.utils";

async function createManager(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  plantId: string
) {
  const role = await prisma.role.findFirstOrThrow({
    where: { tenantId: owner.tenantId, name: "Manager" }
  });
  const mobile = randomMobile();
  const password = "Password@123";
  const user = await prisma.user.create({
    data: {
      tenantId: owner.tenantId,
      fullName: `D07 Manager ${Date.now()}`,
      mobile,
      passwordHash: await hashPassword(password),
      roleId: role.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({
    data: {
      tenantId: owner.tenantId,
      userId: user.id,
      plantId,
      isActive: true
    }
  });
  const login = await owner.request
    .post("/api/v1/auth/login")
    .send({ identifier: mobile, password });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  return {
    user,
    token: login.body.data.accessToken as string
  };
}

async function seedD07Reporting(owner: Awaited<ReturnType<typeof registerTenant>>) {
  const plantA = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `D07 Plant A ${Date.now()}`,
      address: "A Industrial Area",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const plantB = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `D07 Plant B ${Date.now()}`,
      address: "B Industrial Area",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });

  const unit = await prisma.unit.create({
    data: {
      tenantId: owner.tenantId,
      name: `D07 Kg ${Date.now()}`,
      code: `D07K${Math.floor(Math.random() * 999999)}`,
      status: "ACTIVE"
    }
  });
  const material = await prisma.materialType.create({
    data: {
      tenantId: owner.tenantId,
      name: `D07 Clay ${Date.now()}`,
      unitId: unit.id,
      status: "ACTIVE"
    }
  });
  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `D07 Brick ${Date.now()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });
  const brickB = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `D07 Brick B ${Date.now()}`,
      sizeLabel: "9 Inch",
      status: "ACTIVE"
    }
  });

  const recipe = await prisma.productionRecipe.create({
    data: {
      tenantId: owner.tenantId,
      brickSizeId: brick.id,
      name: `D07 Historical Recipe ${Date.now()}`,
      isDefault: false,
      isActive: true,
      version: 3,
      createdBy: owner.userId
    }
  });
  const machine = await prisma.productionMachine.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plantA.id,
      name: `D07 Machine ${Date.now()}`,
      code: `D07M${Math.floor(Math.random() * 99999)}`
    }
  });
  const shift = await prisma.productionShift.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plantA.id,
      name: `D07 Shift ${Date.now()}`,
      startTime: "06:00",
      endTime: "14:00"
    }
  });

  const supervisorRole = await prisma.role.findFirstOrThrow({
    where: { tenantId: owner.tenantId, name: "Supervisor" }
  });
  const supervisor = await prisma.user.create({
    data: {
      tenantId: owner.tenantId,
      fullName: `D07 Supervisor ${Date.now()}`,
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
      plantId: plantA.id,
      isActive: true
    }
  });

  const now = new Date();
  const p1 = await prisma.production.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plantA.id,
      brickSizeId: brick.id,
      recipeId: recipe.id,
      recipeName: recipe.name,
      recipeVersion: recipe.version,
      productionDate: now,
      shift: "MORNING",
      machineId: machine.id,
      machineName: machine.name,
      shiftId: shift.id,
      shiftName: shift.name,
      supervisorUserId: supervisor.id,
      supervisorName: supervisor.fullName,
      plannedQuantity: 120,
      quantityProduced: 100,
      status: "POSTED",
      idempotencyKey: `d07-p1-${Date.now()}-${Math.random()}`,
      createdBy: owner.userId
    }
  });
  await prisma.productionMaterialConsumption.create({
    data: {
      tenantId: owner.tenantId,
      productionId: p1.id,
      materialId: material.id,
      unitId: unit.id,
      quantityConsumed: 12,
      calculatedQuantity: 10,
      isOverridden: true,
      overrideReason: "D07 test variance",
      overrideActorId: owner.userId,
      overrideTimestamp: now
    }
  });
  await prisma.productionCostSnapshot.create({
    data: {
      tenantId: owner.tenantId,
      productionId: p1.id,
      totalMaterialCost: 1000,
      costPerBrick: 10,
      materialBreakdown: [],
      labourCost: 200,
      totalDirectCost: 1200,
      directCostPerBrick: 12,
      labourBreakdown: [],
      calculationVersion: 2,
      costCoverage: "MATERIAL_PLUS_LINKED_LABOUR"
    }
  });

  const p2 = await prisma.production.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plantA.id,
      brickSizeId: brick.id,
      productionDate: now,
      shift: "NIGHT",
      quantityProduced: 50,
      plannedQuantity: 50,
      status: "POSTED",
      idempotencyKey: `d07-p2-${Date.now()}-${Math.random()}`,
      createdBy: owner.userId
    }
  });
  await prisma.productionMaterialConsumption.create({
    data: {
      tenantId: owner.tenantId,
      productionId: p2.id,
      materialId: material.id,
      unitId: unit.id,
      quantityConsumed: 5,
      calculatedQuantity: 5,
      isOverridden: false
    }
  });
  await prisma.productionCostSnapshot.create({
    data: {
      tenantId: owner.tenantId,
      productionId: p2.id,
      totalMaterialCost: 500,
      costPerBrick: 10,
      materialBreakdown: [],
      labourCost: 0,
      totalDirectCost: 500,
      directCostPerBrick: 10,
      labourBreakdown: [],
      calculationVersion: 2,
      costCoverage: "MATERIAL_PLUS_LINKED_LABOUR"
    }
  });

  const p3 = await prisma.production.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plantA.id,
      brickSizeId: brick.id,
      productionDate: now,
      quantityProduced: 30,
      status: "REVERSED",
      reversalReason: "D07 historical reversal",
      reversedAt: now,
      reversedBy: owner.userId,
      reversalIdempotencyKey: `d07-p3-rev-${Date.now()}`,
      idempotencyKey: `d07-p3-${Date.now()}-${Math.random()}`,
      createdBy: owner.userId
    }
  });
  await prisma.productionCostSnapshot.create({
    data: {
      tenantId: owner.tenantId,
      productionId: p3.id,
      totalMaterialCost: 300,
      costPerBrick: 10,
      materialBreakdown: [],
      labourCost: 0,
      totalDirectCost: 300,
      directCostPerBrick: 10,
      labourBreakdown: [],
      calculationVersion: 2,
      costCoverage: "MATERIAL_PLUS_LINKED_LABOUR",
      reversedAt: now,
      reversalReason: "D07 historical reversal"
    }
  });

  const p4 = await prisma.production.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plantB.id,
      brickSizeId: brickB.id,
      productionDate: now,
      quantityProduced: 500,
      status: "POSTED",
      idempotencyKey: `d07-p4-${Date.now()}-${Math.random()}`,
      createdBy: owner.userId
    }
  });
  await prisma.productionCostSnapshot.create({
    data: {
      tenantId: owner.tenantId,
      productionId: p4.id,
      totalMaterialCost: 5000,
      costPerBrick: 10,
      materialBreakdown: [],
      labourCost: 0,
      totalDirectCost: 5000,
      directCostPerBrick: 10,
      labourBreakdown: [],
      calculationVersion: 2,
      costCoverage: "MATERIAL_PLUS_LINKED_LABOUR"
    }
  });

  // Retire referenced masters after posting. History must remain filterable/readable.
  await prisma.productionRecipe.update({ where: { id: recipe.id }, data: { isActive: false } });
  await prisma.productionMachine.update({ where: { id: machine.id }, data: { status: "INACTIVE" } });
  await prisma.productionShift.update({ where: { id: shift.id }, data: { status: "INACTIVE" } });
  await prisma.user.update({ where: { id: supervisor.id }, data: { status: "INACTIVE" } });

  return {
    plantA,
    plantB,
    unit,
    material,
    brick,
    brickB,
    recipe,
    machine,
    shift,
    supervisor,
    p1,
    p2,
    p3,
    p4,
    now
  };
}

test("integration: D07 history filters and inactive historical options are server-side and scope-safe", async () => {
  const owner = await registerTenant();
  const ctx = await seedD07Reporting(owner);
  const today = formatDashboardLocalDate(ctx.now);

  const filtered = await owner.request
    .get("/api/v1/productions")
    .query({
      page: 1,
      pageSize: 1,
      plantId: ctx.plantA.id,
      dateFrom: today,
      dateTo: today,
      brickSizeId: ctx.brick.id,
      recipeId: ctx.recipe.id,
      machineId: ctx.machine.id,
      shiftId: ctx.shift.id,
      legacyShift: "MORNING",
      supervisorUserId: ctx.supervisor.id,
      status: "POSTED",
      hasMaterialOverride: "true"
    })
    .set("Authorization", `Bearer ${owner.token}`);

  assert.equal(filtered.status, 200, JSON.stringify(filtered.body));
  assert.equal(filtered.body.data.length, 1);
  assert.equal(filtered.body.data[0].id, ctx.p1.id);

  const automatic = await owner.request
    .get("/api/v1/productions")
    .query({
      plantId: ctx.plantA.id,
      status: "POSTED",
      hasMaterialOverride: "false"
    })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(automatic.status, 200, JSON.stringify(automatic.body));
  assert.deepEqual(automatic.body.data.map((row: any) => row.id), [ctx.p2.id]);

  const reversed = await owner.request
    .get("/api/v1/productions")
    .query({ plantId: ctx.plantA.id, status: "REVERSED" })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(reversed.status, 200, JSON.stringify(reversed.body));
  assert.deepEqual(reversed.body.data.map((row: any) => row.id), [ctx.p3.id]);

  const options = await owner.request
    .get("/api/v1/production-reports/history-filter-options")
    .query({ plantId: ctx.plantA.id })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(options.status, 200, JSON.stringify(options.body));
  assert.ok(options.body.data.bricks.some((row: any) => row.id === ctx.brick.id));
  assert.ok(options.body.data.recipes.some((row: any) => row.id === ctx.recipe.id && row.isActive === false));
  assert.ok(options.body.data.machines.some((row: any) => row.id === ctx.machine.id && row.status === "INACTIVE"));
  assert.ok(options.body.data.shifts.some((row: any) => row.id === ctx.shift.id && row.status === "INACTIVE"));
  assert.ok(options.body.data.supervisors.some((row: any) => row.id === ctx.supervisor.id && row.status === "INACTIVE"));
  assert.ok(options.body.data.legacyShifts.includes("MORNING"));

  const invalidRange = await owner.request
    .get("/api/v1/productions")
    .query({ plantId: ctx.plantA.id, dateFrom: "2026-09-10", dateTo: "2026-09-01" })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(invalidRange.status, 400, JSON.stringify(invalidRange.body));
  assert.equal(invalidRange.body.error.code, "PRODUCTION_HISTORY_RANGE_INVALID");
});

test("integration: D07 reports/dashboard exclude reversed output and respect non-owner plant scope", async () => {
  const owner = await registerTenant();
  const ctx = await seedD07Reporting(owner);
  const manager = await createManager(owner, ctx.plantA.id);
  const today = formatDashboardLocalDate(ctx.now);

  const cost = await owner.request
    .get("/api/v1/production-reports/direct-cost")
    .query({ period: "CUSTOM", dateFrom: today, dateTo: today, plantId: ctx.plantA.id })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(cost.status, 200, JSON.stringify(cost.body));
  assert.equal(cost.body.data.knownDirectCost.productionCount, 2);
  assert.equal(cost.body.data.knownDirectCost.outputQuantity, "150");
  assert.equal(cost.body.data.knownDirectCost.materialCost, "1500");
  assert.equal(cost.body.data.knownDirectCost.linkedLabourCost, "200");
  assert.equal(cost.body.data.knownDirectCost.totalDirectCost, "1700");

  const productivity = await owner.request
    .get("/api/v1/production-reports/productivity")
    .query({
      period: "CUSTOM",
      dateFrom: today,
      dateTo: today,
      plantId: ctx.plantA.id,
      machineId: ctx.machine.id
    })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(productivity.status, 200, JSON.stringify(productivity.body));
  assert.equal(productivity.body.data.rows.length, 1);
  assert.equal(productivity.body.data.rows[0].machineId, ctx.machine.id);
  assert.equal(productivity.body.data.rows[0].quantityProduced, "100");
  assert.equal(productivity.body.data.rows[0].plannedQuantity, "120");
  assert.equal(productivity.body.data.rows[0].achievementPct, "83.33");
  assert.equal(productivity.body.data.rows[0].machineName, ctx.machine.name);

  const variance = await owner.request
    .get("/api/v1/production-reports/variance")
    .query({ period: "CUSTOM", dateFrom: today, dateTo: today, plantId: ctx.plantA.id })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(variance.status, 200, JSON.stringify(variance.body));
  assert.equal(variance.body.data.summary.productionCount, 2);
  assert.equal(variance.body.data.summary.overrideRows, 1);

  const dashboard = await owner.request
    .get("/api/v1/production-dashboard/summary")
    .query({ plantId: ctx.plantA.id, fromDate: today, toDate: today })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(dashboard.status, 200, JSON.stringify(dashboard.body));
  assert.equal(dashboard.body.data.rangeProduction.totalQuantityProduced, "150");
  assert.equal(dashboard.body.data.operationsSummary.reversedProductionCount, 1);
  assert.equal(dashboard.body.data.operationsSummary.productionWithOverridesCount, 1);
  assert.equal(dashboard.body.data.operationsSummary.costedProductionCount, 2);
  assert.equal(dashboard.body.data.operationsSummary.knownDirectCost, "1700");

  const managerHistory = await owner.request
    .get("/api/v1/productions")
    .query({ page: 1, pageSize: 100 })
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(managerHistory.status, 200, JSON.stringify(managerHistory.body));
  assert.equal(managerHistory.body.data.length, 3);
  assert.ok(managerHistory.body.data.every((row: any) => row.plantId === ctx.plantA.id));

  const managerCost = await owner.request
    .get("/api/v1/production-reports/direct-cost")
    .query({ period: "CUSTOM", dateFrom: today, dateTo: today })
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(managerCost.status, 200, JSON.stringify(managerCost.body));
  assert.equal(managerCost.body.data.knownDirectCost.productionCount, 2);
  assert.equal(managerCost.body.data.knownDirectCost.totalDirectCost, "1700");

  const managerDashboard = await owner.request
    .get("/api/v1/production-dashboard/summary")
    .query({ fromDate: today, toDate: today })
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(managerDashboard.status, 200, JSON.stringify(managerDashboard.body));
  assert.equal(managerDashboard.body.data.rangeProduction.totalQuantityProduced, "150");

  const forbiddenPlant = await owner.request
    .get("/api/v1/production-reports/direct-cost")
    .query({ period: "CUSTOM", dateFrom: today, dateTo: today, plantId: ctx.plantB.id })
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(forbiddenPlant.status, 403, JSON.stringify(forbiddenPlant.body));

  const forbiddenOptions = await owner.request
    .get("/api/v1/production-reports/history-filter-options")
    .query({ plantId: ctx.plantB.id })
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(forbiddenOptions.status, 403, JSON.stringify(forbiddenOptions.body));
});

test("integration: D07 routine production does not notify; reversal/correction notifications are deduped", async () => {
  const owner = await registerTenant();

  const plant = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `D07 Notify Plant ${Date.now()}`,
      address: "Notify Area",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const unit = await prisma.unit.create({
    data: {
      tenantId: owner.tenantId,
      name: `D07 Notify Unit ${Date.now()}`,
      code: `D07N${Math.floor(Math.random() * 999999)}`,
      status: "ACTIVE"
    }
  });
  const material = await prisma.materialType.create({
    data: {
      tenantId: owner.tenantId,
      name: `D07 Notify Material ${Date.now()}`,
      unitId: unit.id,
      status: "ACTIVE"
    }
  });
  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `D07 Notify Brick ${Date.now()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });
  const vendor = await prisma.vendor.create({
    data: {
      tenantId: owner.tenantId,
      name: `D07 Notify Vendor ${Date.now()}`,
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
      idempotencyKey: `d07-notify-purchase-${Date.now()}`,
      useAdvance: false
    });
  assert.equal(purchase.status, 201, JSON.stringify(purchase.body));

  const create = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: plant.id,
      brickSizeId: brick.id,
      productionDate: new Date().toISOString(),
      quantityProduced: 10,
      idempotencyKey: `d07-notify-prod-${Date.now()}`,
      materialConsumptions: [{
        materialId: material.id,
        unitId: unit.id,
        quantityConsumed: 10,
        calculatedQuantity: 8,
        isOverridden: true,
        overrideReason: "Actual moisture higher"
      }]
    });
  assert.equal(create.status, 201, JSON.stringify(create.body));
  const productionId = create.body.data.id as string;

  assert.equal(
    await prisma.notificationOutbox.count({
      where: {
        tenantId: owner.tenantId,
        aggregateId: productionId,
        eventCode: { in: ["PRODUCTION_RECORDED", "PRODUCTION_CONSUMPTION_OVERRIDE"] }
      }
    }),
    0
  );

  const reversalKey = `d07-notify-reverse-${Date.now()}`;
  const reverse = await owner.request
    .post(`/api/v1/productions/${productionId}/reverse`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ reason: "D07 correction required", idempotencyKey: reversalKey });
  assert.equal(reverse.status, 200, JSON.stringify(reverse.body));

  assert.equal(
    await prisma.notificationOutbox.count({
      where: {
        tenantId: owner.tenantId,
        eventCode: "PRODUCTION_REVERSED",
        aggregateId: productionId
      }
    }),
    1
  );

  const replay = await owner.request
    .post(`/api/v1/productions/${productionId}/reverse`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ reason: "D07 correction required", idempotencyKey: reversalKey });
  assert.equal(replay.status, 200, JSON.stringify(replay.body));

  assert.equal(
    await prisma.notificationOutbox.count({
      where: {
        tenantId: owner.tenantId,
        eventCode: "PRODUCTION_REVERSED",
        aggregateId: productionId
      }
    }),
    1
  );

  const correction = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: plant.id,
      brickSizeId: brick.id,
      productionDate: new Date().toISOString(),
      correctionOfProductionId: productionId,
      quantityProduced: 10,
      idempotencyKey: `d07-notify-correct-${Date.now()}`,
      materialConsumptions: [{
        materialId: material.id,
        unitId: unit.id,
        quantityConsumed: 8,
        calculatedQuantity: 8
      }]
    });
  assert.equal(correction.status, 201, JSON.stringify(correction.body));
  const correctionId = correction.body.data.id as string;

  assert.equal(
    await prisma.notificationOutbox.count({
      where: {
        tenantId: owner.tenantId,
        eventCode: "PRODUCTION_CORRECTED",
        aggregateId: correctionId
      }
    }),
    1
  );
  assert.equal(
    await prisma.notificationOutbox.count({
      where: {
        tenantId: owner.tenantId,
        aggregateId: correctionId,
        eventCode: { in: ["PRODUCTION_RECORDED", "PRODUCTION_CONSUMPTION_OVERRIDE"] }
      }
    }),
    0
  );
});
