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
