import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";
import { hashPassword } from "../../src/modules/auth/utils/password";

async function setupProductionContext(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({
    data: { tenantId, name: `Prod Plant ${Date.now()}-${Math.random()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });

  const unit = await prisma.unit.create({
    data: { tenantId, name: `Kg ${Date.now()}`, code: `KG${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" }
  });
  const wrongUnit = await prisma.unit.create({
    data: { tenantId, name: `Ltr ${Date.now()}`, code: `LT${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" }
  });
  const material = await prisma.materialType.create({
    data: { tenantId, name: `Clay ${Date.now()}`, unitId: unit.id, status: "ACTIVE" }
  });
  const brick = await prisma.brickSize.create({
    data: { tenantId, name: `4x8-${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" }
  });

  await prisma.materialStock.create({
    data: {
      tenantId,
      plantId: plant.id,
      materialId: material.id,
      unitId: unit.id,
      currentQuantity: 100
    }
  });

  return { plant, unit, wrongUnit, material, brick };
}

async function createUserTokenByRole(input: { request: any; tenantId: string; roleName: "Supervisor" | "Accountant" }) {
  const role = await prisma.role.findFirstOrThrow({ where: { tenantId: input.tenantId, name: input.roleName } });
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const password = "Password@123";
  const user = await prisma.user.create({
    data: {
      tenantId: input.tenantId,
      fullName: `${input.roleName} User`,
      mobile,
      passwordHash: await hashPassword(password),
      roleId: role.id
    }
  });
  const login = await input.request.post("/api/v1/auth/login").send({ identifier: mobile, password });
  assert.equal(login.status, 200);
  return { token: login.body.data.accessToken as string, userId: user.id };
}

test("integration: production creation updates finished stock, material stock, and ledgers consistently", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await setupProductionContext(tenantId, userId);
  const key = `prod-ok-${Date.now()}`;

  const res = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    shift: "MORNING",
    quantityProduced: 500,
    idempotencyKey: key,
    materialConsumptions: [{ materialId: material.id, unitId: unit.id, quantityConsumed: 25 }]
  });
  assert.equal(res.status, 201);

  const production = await prisma.production.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(production.length, 1);

  const stock = await prisma.materialStock.findUniqueOrThrow({ where: { tenantId_plantId_materialId: { tenantId, plantId: plant.id, materialId: material.id } } });
  assert.equal(String(stock.currentQuantity), "75");

  const fg = await prisma.finishedGoodsStock.findUniqueOrThrow({ where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } } });
  assert.equal(String(fg.availableQuantity), "500");

  const materialLedgers = await prisma.materialStockLedger.findMany({ where: { tenantId, plantId: plant.id, materialId: material.id, referenceId: production[0].id } });
  assert.equal(materialLedgers.length, 1);
  assert.equal(materialLedgers[0].ledgerType, "PRODUCTION_OUT");

  const prodLedgers = await prisma.productionLedger.findMany({ where: { tenantId, plantId: plant.id, brickSizeId: brick.id, referenceId: production[0].id } });
  assert.equal(prodLedgers.length, 1);
  assert.equal(prodLedgers[0].ledgerType, "PRODUCTION_IN");
});

test("integration: production rollback on insufficient stock keeps production, stock, and ledgers unchanged", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await setupProductionContext(tenantId, userId);

  await prisma.materialStock.update({
    where: { tenantId_plantId_materialId: { tenantId, plantId: plant.id, materialId: material.id } },
    data: { currentQuantity: 1 }
  });

  const before = {
    production: await prisma.production.count({ where: { tenantId } }),
    materialLedger: await prisma.materialStockLedger.count({ where: { tenantId } }),
    productionLedger: await prisma.productionLedger.count({ where: { tenantId } }),
    finishedStock: await prisma.finishedGoodsStock.count({ where: { tenantId } })
  };

  const res = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    idempotencyKey: `prod-insuff-${Date.now()}`,
    materialConsumptions: [{ materialId: material.id, unitId: unit.id, quantityConsumed: 10 }]
  });
  assert.equal(res.status, 400);
  assert.equal(res.body?.errorCode, "INSUFFICIENT_STOCK");
  assert.match(String(res.body?.message ?? ""), /Insufficient stock for/i);
  assert.match(String(res.body?.message ?? ""), /Available:\s*1/i);
  assert.match(String(res.body?.message ?? ""), /Required:\s*10/i);

  const after = {
    production: await prisma.production.count({ where: { tenantId } }),
    materialLedger: await prisma.materialStockLedger.count({ where: { tenantId } }),
    productionLedger: await prisma.productionLedger.count({ where: { tenantId } }),
    finishedStock: await prisma.finishedGoodsStock.count({ where: { tenantId } })
  };
  assert.deepEqual(after, before);
});

test("integration: production validation enforces future date, duplicate material rows, unit mismatch, and required consumption rows", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, wrongUnit, material, brick } = await setupProductionContext(tenantId, userId);

  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const future = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: tomorrow,
    quantityProduced: 100,
    idempotencyKey: `prod-future-${Date.now()}`,
    materialConsumptions: [{ materialId: material.id, unitId: unit.id, quantityConsumed: 1 }]
  });
  assert.equal(future.status, 422);

  const duplicate = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    idempotencyKey: `prod-dup-${Date.now()}`,
    materialConsumptions: [
      { materialId: material.id, unitId: unit.id, quantityConsumed: 1 },
      { materialId: material.id, unitId: unit.id, quantityConsumed: 2 }
    ]
  });
  assert.equal(duplicate.status, 422);

  const wrongU = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    idempotencyKey: `prod-unit-${Date.now()}`,
    materialConsumptions: [{ materialId: material.id, unitId: wrongUnit.id, quantityConsumed: 1 }]
  });
  assert.equal(wrongU.status, 400);

  const empty = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    idempotencyKey: `prod-empty-${Date.now()}`,
    materialConsumptions: []
  });
  assert.equal(empty.status, 422);
});

test("integration: production idempotent replay prevents duplicate finished stock, material deductions, and production ledgers", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await setupProductionContext(tenantId, userId);
  const key = `prod-replay-${Date.now()}`;
  const payload = {
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 200,
    idempotencyKey: key,
    materialConsumptions: [{ materialId: material.id, unitId: unit.id, quantityConsumed: 20 }]
  };

  const first = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send(payload);
  const replay = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(first.status, 201);
  assert.equal(replay.status, 200);

  const prods = await prisma.production.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(prods.length, 1);

  const fg = await prisma.finishedGoodsStock.findUniqueOrThrow({ where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } } });
  assert.equal(String(fg.availableQuantity), "200");

  const materialLedger = await prisma.materialStockLedger.findMany({ where: { tenantId, referenceId: prods[0].id, ledgerType: "PRODUCTION_OUT" } });
  const productionLedger = await prisma.productionLedger.findMany({ where: { tenantId, referenceId: prods[0].id, ledgerType: "PRODUCTION_IN" } });
  assert.equal(materialLedger.length, 1);
  assert.equal(productionLedger.length, 1);
});

test("integration: concurrent production submissions keep stock, finished stock, and ledgers consistent", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await setupProductionContext(tenantId, userId);

  const calls = Array.from({ length: 3 }).map((_, i) =>
    request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
      plantId: plant.id,
      brickSizeId: brick.id,
      productionDate: new Date().toISOString(),
      quantityProduced: 100,
      idempotencyKey: `prod-con-${Date.now()}-${i}`,
      materialConsumptions: [{ materialId: material.id, unitId: unit.id, quantityConsumed: 10 }]
    })
  );

  const responses = await Promise.all(calls);
  responses.forEach((r) => assert.equal(r.status, 201));

  const stock = await prisma.materialStock.findUniqueOrThrow({ where: { tenantId_plantId_materialId: { tenantId, plantId: plant.id, materialId: material.id } } });
  assert.equal(String(stock.currentQuantity), "70");

  const fg = await prisma.finishedGoodsStock.findUniqueOrThrow({ where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } } });
  assert.equal(String(fg.availableQuantity), "300");

  const materialLedgerCount = await prisma.materialStockLedger.count({ where: { tenantId, plantId: plant.id, materialId: material.id, ledgerType: "PRODUCTION_OUT" } });
  const productionLedgerCount = await prisma.productionLedger.count({ where: { tenantId, plantId: plant.id, brickSizeId: brick.id, ledgerType: "PRODUCTION_IN" } });
  assert.equal(materialLedgerCount, 3);
  assert.equal(productionLedgerCount, 3);
});

test("integration: multi-material production writes material-wise deductions and correct balanceAfter", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await setupProductionContext(tenantId, userId);
  const material2 = await prisma.materialType.create({
    data: { tenantId, name: `Sand ${Date.now()}`, unitId: unit.id, status: "ACTIVE" }
  });
  await prisma.materialStock.create({
    data: { tenantId, plantId: plant.id, materialId: material2.id, unitId: unit.id, currentQuantity: 60 }
  });

  const key = `prod-multi-${Date.now()}`;
  const res = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 120,
    idempotencyKey: key,
    materialConsumptions: [
      { materialId: material.id, unitId: unit.id, quantityConsumed: 30 },
      { materialId: material2.id, unitId: unit.id, quantityConsumed: 10 }
    ]
  });
  assert.equal(res.status, 201);

  const prod = await prisma.production.findFirstOrThrow({ where: { tenantId, idempotencyKey: key } });
  const stock1 = await prisma.materialStock.findUniqueOrThrow({ where: { tenantId_plantId_materialId: { tenantId, plantId: plant.id, materialId: material.id } } });
  const stock2 = await prisma.materialStock.findUniqueOrThrow({ where: { tenantId_plantId_materialId: { tenantId, plantId: plant.id, materialId: material2.id } } });
  assert.equal(String(stock1.currentQuantity), "70");
  assert.equal(String(stock2.currentQuantity), "50");

  const ledgers = await prisma.materialStockLedger.findMany({
    where: { tenantId, referenceId: prod.id, ledgerType: "PRODUCTION_OUT" },
    orderBy: { createdAt: "asc" }
  });
  assert.equal(ledgers.length, 2);
  const byMaterial = new Map(ledgers.map((l) => [l.materialId, l]));
  assert.equal(String(byMaterial.get(material.id)?.balanceAfter), "70");
  assert.equal(String(byMaterial.get(material2.id)?.balanceAfter), "50");
});

test("integration: guarded atomic decrement under contention allows only one success when stock is insufficient for both", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await setupProductionContext(tenantId, userId);

  await prisma.materialStock.update({
    where: { tenantId_plantId_materialId: { tenantId, plantId: plant.id, materialId: material.id } },
    data: { currentQuantity: 10 }
  });

  const payload = (idempotencyKey: string) => ({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    idempotencyKey,
    materialConsumptions: [{ materialId: material.id, unitId: unit.id, quantityConsumed: 10 }]
  });

  const [r1, r2] = await Promise.all([
    request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send(payload(`prod-atomic-${Date.now()}-1`)),
    request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send(payload(`prod-atomic-${Date.now()}-2`))
  ]);

  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 400]);

  const stock = await prisma.materialStock.findUniqueOrThrow({
    where: { tenantId_plantId_materialId: { tenantId, plantId: plant.id, materialId: material.id } }
  });
  assert.equal(String(stock.currentQuantity), "0");
  const materialLedgerCount = await prisma.materialStockLedger.count({ where: { tenantId, plantId: plant.id, materialId: material.id, ledgerType: "PRODUCTION_OUT" } });
  const productionCount = await prisma.production.count({ where: { tenantId, plantId: plant.id } });
  assert.equal(materialLedgerCount, 1);
  assert.equal(productionCount, 1);
});

test("integration: supervisor allowed and accountant denied for production create", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await setupProductionContext(tenantId, userId);
  const supervisor = await createUserTokenByRole({ request, tenantId, roleName: "Supervisor" });
  const accountant = await createUserTokenByRole({ request, tenantId, roleName: "Accountant" });

  await prisma.userPlant.create({ data: { tenantId, userId: supervisor.userId, plantId: plant.id, isActive: true } });
  await prisma.userPlant.create({ data: { tenantId, userId: accountant.userId, plantId: plant.id, isActive: true } });

  const payload = {
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 50,
    idempotencyKey: `prod-rbac-${Date.now()}`,
    materialConsumptions: [{ materialId: material.id, unitId: unit.id, quantityConsumed: 5 }]
  };

  const allowed = await request.post("/api/v1/productions").set("Authorization", `Bearer ${supervisor.token}`).send(payload);
  assert.equal(allowed.status, 201);

  const denied = await request.post("/api/v1/productions").set("Authorization", `Bearer ${accountant.token}`).send({ ...payload, idempotencyKey: `${payload.idempotencyKey}-denied` });
  assert.equal(denied.status, 403);
});

test("integration: auto-consumption calculation and override persist with immutable cost snapshot", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await setupProductionContext(tenantId, userId);

  const recipe = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send({
    name: `Recipe-${Date.now()}`,
    brickSizeId: brick.id,
    isDefault: true,
    isActive: true,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.2 }]
  });
  assert.equal(recipe.status, 201);

  const calc = await request.post("/api/v1/auto-consumption/calculate").set("Authorization", `Bearer ${token}`).send({
    brickSizeId: brick.id,
    quantityProduced: 100,
    recipeId: recipe.body.data.id
  });
  assert.equal(calc.status, 200);
  assert.equal(calc.body.data.materialConsumptions.length, 1);
  assert.equal(calc.body.data.materialConsumptions[0].calculatedQuantity, "20");

  const create = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    recipeId: recipe.body.data.id,
    recipeName: recipe.body.data.name,
    recipeVersion: recipe.body.data.version,
    idempotencyKey: `prod-4a-${Date.now()}`,
    materialConsumptions: [
      {
        materialId: material.id,
        unitId: unit.id,
        calculatedQuantity: 20,
        quantityConsumed: 22,
        isOverridden: true
      }
    ]
  });
  assert.equal(create.status, 201);

  const created = await prisma.production.findUniqueOrThrow({ where: { id: create.body.data.id } });
  assert.equal(created.recipeId, recipe.body.data.id);
  assert.equal(created.recipeVersion, recipe.body.data.version);

  const consumption = await prisma.productionMaterialConsumption.findFirstOrThrow({ where: { productionId: created.id, materialId: material.id } });
  assert.equal(String(consumption.calculatedQuantity), "20");
  assert.equal(String(consumption.quantityConsumed), "22");
  assert.equal(consumption.isOverridden, true);

  const snapshot = await prisma.productionCostSnapshot.findUniqueOrThrow({ where: { productionId: created.id } });
  assert.equal(String(snapshot.totalMaterialCost), "0");
  assert.equal(String(snapshot.costPerBrick), "0");
  assert.equal(consumption.overrideActorId, userId);
  assert.ok(consumption.overrideTimestamp);
});

test("integration: immutable cost snapshot does not change after new material rates and recipe update", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await setupProductionContext(tenantId, userId);

  await prisma.materialPurchase.create({
    data: {
      tenantId,
      plantId: plant.id,
      vendorId: (await prisma.vendor.create({ data: { tenantId, name: `Vendor-${Date.now()}`, status: "ACTIVE" } })).id,
      materialId: material.id,
      unitId: unit.id,
      quantity: 100,
      rate: 10,
      materialAmount: 1000,
      totalAmount: 1000,
      paymentStatus: "PAID",
      paidAmount: 1000,
      dueAmount: 0,
      paymentMethod: "CASH",
      purchaseDate: new Date(),
      createdBy: userId
    }
  });

  const recipe = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send({
    name: `Immutable-${Date.now()}`,
    brickSizeId: brick.id,
    isDefault: true,
    isActive: true,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.2 }]
  });
  assert.equal(recipe.status, 201);

  const create = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    recipeId: recipe.body.data.id,
    recipeVersion: recipe.body.data.version,
    idempotencyKey: `prod-imm-${Date.now()}`,
    materialConsumptions: [{ materialId: material.id, unitId: unit.id, quantityConsumed: 20, calculatedQuantity: 20 }]
  });
  assert.equal(create.status, 201);
  const before = await prisma.productionCostSnapshot.findUniqueOrThrow({ where: { productionId: create.body.data.id } });
  assert.equal(String(before.totalMaterialCost), "200");

  await prisma.materialPurchase.create({
    data: {
      tenantId,
      plantId: plant.id,
      vendorId: (await prisma.vendor.create({ data: { tenantId, name: `Vendor2-${Date.now()}`, status: "ACTIVE" } })).id,
      materialId: material.id,
      unitId: unit.id,
      quantity: 100,
      rate: 20,
      materialAmount: 2000,
      totalAmount: 2000,
      paymentStatus: "PAID",
      paidAmount: 2000,
      dueAmount: 0,
      paymentMethod: "CASH",
      purchaseDate: new Date(),
      createdBy: userId
    }
  });

  const updateRecipe = await request.patch(`/api/v1/production-recipes/${recipe.body.data.id}`).set("Authorization", `Bearer ${token}`).send({
    version: recipe.body.data.version,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.3 }],
    idempotencyKey: `imm-up-${Date.now()}`
  });
  assert.equal(updateRecipe.status, 200);

  const after = await prisma.productionCostSnapshot.findUniqueOrThrow({ where: { productionId: create.body.data.id } });
  assert.equal(String(after.totalMaterialCost), "200");
  assert.equal(String(after.costPerBrick), "2");
});

test("integration: cement BAG recipe entry in KG is internally converted to BAG before auto-consumption", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, brick } = await setupProductionContext(tenantId, userId);

  const bagUnit = await prisma.unit.create({
    data: { tenantId, name: `Bag ${Date.now()}`, code: "BAG", status: "ACTIVE" }
  });
  const cement = await prisma.materialType.create({
    data: { tenantId, name: "Cement", unitId: bagUnit.id, status: "ACTIVE" }
  });
  await prisma.materialStock.create({
    data: { tenantId, plantId: plant.id, materialId: cement.id, unitId: bagUnit.id, currentQuantity: 1000 }
  });

  const recipe = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send({
    name: `CementBagConv-${Date.now()}`,
    brickSizeId: brick.id,
    isDefault: true,
    isActive: true,
    // Entered in KG per brick, but unit is BAG. Expected save: 0.217/50 = 0.00434 BAG
    materials: [{ materialId: cement.id, unitId: bagUnit.id, consumptionPerUnit: 0.217 }]
  });
  assert.equal(recipe.status, 201);
  assert.equal(recipe.body.data.materials.length, 1);
  assert.equal(recipe.body.data.materials[0].unitId, bagUnit.id);
  assert.equal(recipe.body.data.materials[0].consumptionPerUnit, "0.00434");

  const calc = await request.post("/api/v1/auto-consumption/calculate").set("Authorization", `Bearer ${token}`).send({
    brickSizeId: brick.id,
    quantityProduced: 10000,
    recipeId: recipe.body.data.id
  });
  assert.equal(calc.status, 200);
  assert.equal(calc.body.data.materialConsumptions[0].calculatedQuantity, "43.4");
});

test("integration: recipe detail API is tenant-scoped and returns 404 across tenants", async () => {
  const t1 = await registerTenant();
  const t2 = await registerTenant();
  const c1 = await setupProductionContext(t1.tenantId, t1.userId);
  const c2 = await setupProductionContext(t2.tenantId, t2.userId);

  const created = await t1.request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${t1.token}`).send({
    name: `Detail-${Date.now()}`,
    brickSizeId: c1.brick.id,
    isDefault: true,
    isActive: true,
    materials: [{ materialId: c1.material.id, unitId: c1.unit.id, consumptionPerUnit: 0.1 }],
    idempotencyKey: `recipe-detail-${Date.now()}`
  });
  assert.equal(created.status, 201);

  const own = await t1.request.get(`/api/v1/production-recipes/${created.body.data.id}`).set("Authorization", `Bearer ${t1.token}`);
  assert.equal(own.status, 200);
  assert.equal(own.body.data.id, created.body.data.id);
  assert.equal(Array.isArray(own.body.data.materials), true);

  const cross = await t2.request.get(`/api/v1/production-recipes/${created.body.data.id}`).set("Authorization", `Bearer ${t2.token}`);
  assert.equal(cross.status, 404);
});

test("integration: recipe list supports pagination/search/filter and legacy array compatibility", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { brick, unit, material } = await setupProductionContext(tenantId, userId);

  for (let i = 0; i < 3; i++) {
    const r = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send({
      name: `ListRecipe-${i}-${Date.now()}`,
      brickSizeId: brick.id,
      isDefault: i === 0,
      isActive: i !== 2,
      materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.2 + i }],
      idempotencyKey: `recipe-list-${Date.now()}-${i}`
    });
    assert.equal(r.status, 201);
  }

  const paged = await request.get(`/api/v1/production-recipes?page=1&pageSize=2&search=ListRecipe&isActive=true&brickSizeId=${brick.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(paged.status, 200);
  assert.equal(Array.isArray(paged.body.data.items), true);
  assert.equal(paged.body.data.page, 1);
  assert.equal(paged.body.data.pageSize, 2);

  const legacy = await request.get(`/api/v1/production-recipes?brickSizeId=${brick.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(legacy.status, 200);
  assert.equal(Array.isArray(legacy.body.data), true);
});

test("integration: single-default enforcement keeps one default per tenant+brick under concurrent creates", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { brick, unit, material } = await setupProductionContext(tenantId, userId);

  const payload = (k: string) => ({
    name: `ConcurrentDefault-${k}`,
    brickSizeId: brick.id,
    isDefault: true,
    isActive: true,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.11 }],
    idempotencyKey: k
  });

  const [a, b] = await Promise.all([
    request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send(payload(`recipe-def-${Date.now()}-a`)),
    request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send(payload(`recipe-def-${Date.now()}-b`))
  ]);
  const statuses = [a.status, b.status].sort((x, y) => x - y);
  assert.deepEqual(statuses, [201, 201]);

  const defaults = await prisma.productionRecipe.findMany({ where: { tenantId, brickSizeId: brick.id, isDefault: true, deletedAt: null } });
  assert.equal(defaults.length, 1);
});

test("integration: recipe create/update idempotency is retry-safe", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { brick, unit, material } = await setupProductionContext(tenantId, userId);

  const createPayload = {
    name: `Idem-${Date.now()}`,
    brickSizeId: brick.id,
    isDefault: true,
    isActive: true,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.21 }],
    idempotencyKey: `recipe-idem-create-${Date.now()}`
  };
  const first = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send(createPayload);
  const replay = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send(createPayload);
  assert.equal(first.status, 201);
  assert.equal(replay.status, 201);
  assert.equal(first.body.data.id, replay.body.data.id);

  const updatePayload = {
    name: `${createPayload.name}-Updated`,
    isActive: true,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.25 }],
    idempotencyKey: `recipe-idem-update-${Date.now()}`
  };
  const up1 = await request.patch(`/api/v1/production-recipes/${first.body.data.id}`).set("Authorization", `Bearer ${token}`).send(updatePayload);
  const up2 = await request.patch(`/api/v1/production-recipes/${first.body.data.id}`).set("Authorization", `Bearer ${token}`).send(updatePayload);
  assert.equal(up1.status, 200);
  assert.equal(up2.status, 200);
  assert.equal(up1.body.data.id, up2.body.data.id);
  assert.equal(up1.body.data.name, updatePayload.name);
});

test("integration: recipe concurrent edit rejects stale version", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { brick, unit, material } = await setupProductionContext(tenantId, userId);

  const created = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send({
    name: `CC-${Date.now()}`,
    brickSizeId: brick.id,
    isDefault: false,
    isActive: true,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.2 }],
    idempotencyKey: `recipe-cc-${Date.now()}`
  });
  assert.equal(created.status, 201);

  const baseVersion = created.body.data.version;
  const ok = await request.patch(`/api/v1/production-recipes/${created.body.data.id}`).set("Authorization", `Bearer ${token}`).send({
    name: `${created.body.data.name}-1`,
    version: baseVersion,
    idempotencyKey: `recipe-cc-up-${Date.now()}`
  });
  assert.equal(ok.status, 200);

  const stale = await request.patch(`/api/v1/production-recipes/${created.body.data.id}`).set("Authorization", `Bearer ${token}`).send({
    name: `${created.body.data.name}-stale`,
    version: baseVersion,
    idempotencyKey: `recipe-cc-up-stale-${Date.now()}`
  });
  assert.equal(stale.status, 409);
});

test("integration: recipe create rollback safety leaves no partial recipe on unit mismatch failure", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { brick, unit, wrongUnit, material } = await setupProductionContext(tenantId, userId);

  const beforeRecipes = await prisma.productionRecipe.count({ where: { tenantId } });
  const beforeMaterials = await prisma.productionRecipeMaterial.count({ where: { tenantId } });

  const fail = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send({
    name: `Rollback-${Date.now()}`,
    brickSizeId: brick.id,
    isDefault: false,
    isActive: true,
    materials: [{ materialId: material.id, unitId: wrongUnit.id, consumptionPerUnit: 0.2 }],
    idempotencyKey: `recipe-rollback-${Date.now()}`
  });
  assert.equal(fail.status, 400);

  const afterRecipes = await prisma.productionRecipe.count({ where: { tenantId } });
  const afterMaterials = await prisma.productionRecipeMaterial.count({ where: { tenantId } });
  assert.equal(afterRecipes, beforeRecipes);
  assert.equal(afterMaterials, beforeMaterials);
});

test("integration: production save rejects stale recipe version mismatch", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material, brick } = await setupProductionContext(tenantId, userId);

  const recipe = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send({
    name: `Fresh-${Date.now()}`,
    brickSizeId: brick.id,
    isDefault: true,
    isActive: true,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.2 }],
    idempotencyKey: `recipe-fresh-${Date.now()}`
  });
  assert.equal(recipe.status, 201);

  const updated = await request.patch(`/api/v1/production-recipes/${recipe.body.data.id}`).set("Authorization", `Bearer ${token}`).send({
    name: `${recipe.body.data.name}-v2`,
    version: recipe.body.data.version,
    idempotencyKey: `recipe-fresh-up-${Date.now()}`
  });
  assert.equal(updated.status, 200);

  const staleSave = await request.post("/api/v1/productions").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    brickSizeId: brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    recipeId: recipe.body.data.id,
    recipeVersion: recipe.body.data.version,
    idempotencyKey: `prod-stale-recipe-${Date.now()}`,
    materialConsumptions: [{ materialId: material.id, unitId: unit.id, quantityConsumed: 20, calculatedQuantity: 20 }]
  });
  assert.equal(staleSave.status, 409);
});

test("integration: recipe RBAC allows supervisor read but denies create/update", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { brick, unit, material, plant } = await setupProductionContext(tenantId, userId);

  const created = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${token}`).send({
    name: `RBAC-${Date.now()}`,
    brickSizeId: brick.id,
    isDefault: true,
    isActive: true,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.2 }],
    idempotencyKey: `recipe-rbac-${Date.now()}`
  });
  assert.equal(created.status, 201);

  const supervisor = await createUserTokenByRole({ request, tenantId, roleName: "Supervisor" });
  const accountant = await createUserTokenByRole({ request, tenantId, roleName: "Accountant" });
  await prisma.userPlant.create({ data: { tenantId, userId: supervisor.userId, plantId: plant.id, isActive: true } });
  await prisma.userPlant.create({ data: { tenantId, userId: accountant.userId, plantId: plant.id, isActive: true } });

  const supRead = await request.get(`/api/v1/production-recipes/${created.body.data.id}`).set("Authorization", `Bearer ${supervisor.token}`);
  assert.equal(supRead.status, 200);

  const supCreate = await request.post("/api/v1/production-recipes").set("Authorization", `Bearer ${supervisor.token}`).send({
    name: `RBAC-2-${Date.now()}`,
    brickSizeId: brick.id,
    isDefault: false,
    isActive: true,
    materials: [{ materialId: material.id, unitId: unit.id, consumptionPerUnit: 0.2 }],
    idempotencyKey: `recipe-rbac2-${Date.now()}`
  });
  assert.equal(supCreate.status, 403);

  const accRead = await request.get(`/api/v1/production-recipes/${created.body.data.id}`).set("Authorization", `Bearer ${accountant.token}`);
  assert.equal(accRead.status, 403);
});

test("integration: cost preview uses final overridden quantities deterministically", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const { plant, unit, material } = await setupProductionContext(tenantId, userId);
  const vendor = await prisma.vendor.create({ data: { tenantId, name: `Prev-Vendor-${Date.now()}`, status: "ACTIVE" } });
  await prisma.materialPurchase.create({
    data: {
      tenantId,
      plantId: plant.id,
      vendorId: vendor.id,
      materialId: material.id,
      unitId: unit.id,
      quantity: 100,
      rate: 12.345,
      materialAmount: 1234.5,
      totalAmount: 1234.5,
      paymentStatus: "PAID",
      paidAmount: 1234.5,
      dueAmount: 0,
      paymentMethod: "CASH",
      purchaseDate: new Date(),
      createdBy: userId
    }
  });

  const res = await request.post("/api/v1/productions/cost-preview").set("Authorization", `Bearer ${token}`).send({
    quantityProduced: 100,
    materialConsumptions: [
      { materialId: material.id, quantityConsumed: 22, calculatedQuantity: 20, isOverridden: true, overrideReason: "Moisture adjustment" }
    ]
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.data.materialBreakdown[0].lineCost, "271.7");
  assert.equal(res.body.data.totalMaterialCost, "271.7");
  assert.equal(res.body.data.costPerBrick, "2.717");
});
