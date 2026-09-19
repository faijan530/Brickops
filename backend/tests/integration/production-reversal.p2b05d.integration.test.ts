import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { hashPassword } from "../../src/modules/auth/utils/password";
import { registerTenant } from "../helpers/vendor-test.utils";

async function setupReversibleProduction(owner: Awaited<ReturnType<typeof registerTenant>>, suffix: string) {
  const plant = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `D04 Plant ${suffix} ${Date.now()}-${Math.random()}`,
      address: "Industrial Area",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const unit = await prisma.unit.create({
    data: {
      tenantId: owner.tenantId,
      name: `D04 Kg ${suffix} ${Date.now()}`,
      code: `D04K${Math.floor(Math.random() * 999999)}`,
      status: "ACTIVE"
    }
  });
  const material = await prisma.materialType.create({
    data: {
      tenantId: owner.tenantId,
      name: `D04 Clay ${suffix} ${Date.now()}`,
      unitId: unit.id,
      status: "ACTIVE"
    }
  });
  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `D04 Brick ${suffix} ${Date.now()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });
  const vendor = await prisma.vendor.create({
    data: {
      tenantId: owner.tenantId,
      name: `D04 Vendor ${suffix} ${Date.now()}`,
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
      idempotencyKey: `d04-purchase-${suffix}-${Date.now()}-${Math.random()}`,
      useAdvance: false
    });
  assert.equal(purchase.status, 201, JSON.stringify(purchase.body));

  const productionResponse = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: plant.id,
      brickSizeId: brick.id,
      productionDate: new Date().toISOString(),
      quantityProduced: 100,
      idempotencyKey: `d04-production-${suffix}-${Date.now()}-${Math.random()}`,
      materialConsumptions: [{
        materialId: material.id,
        unitId: unit.id,
        quantityConsumed: 20,
        calculatedQuantity: 20
      }]
    });
  assert.equal(productionResponse.status, 201, JSON.stringify(productionResponse.body));

  return {
    plant,
    unit,
    material,
    brick,
    productionId: productionResponse.body.data.id as string
  };
}

async function createCustomer(tenantId: string, suffix: string) {
  return prisma.customer.create({
    data: {
      tenantId,
      name: `D05 Customer ${suffix} ${Date.now()}`,
      mobile: `8${Math.floor(100000000 + Math.random() * 900000000)}`,
      status: "ACTIVE"
    }
  });
}

async function saleOne(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  ctx: Awaited<ReturnType<typeof setupReversibleProduction>>,
  suffix: string
) {
  const customer = await createCustomer(owner.tenantId, suffix);
  return owner.request
    .post("/api/v1/sales")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: ctx.plant.id,
      customerId: customer.id,
      salesDate: new Date().toISOString(),
      idempotencyKey: `d05-sale-${suffix}-${Date.now()}-${Math.random()}`,
      invoiceType: "NON_GST",
      receivedAmount: 0,
      transportCharge: 0,
      items: [{
        brickSizeId: ctx.brick.id,
        quantity: 1,
        rate: 1
      }]
    });
}

async function reverse(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  productionId: string,
  key: string,
  reason = "Incorrect production entry"
) {
  return owner.request
    .post(`/api/v1/productions/${productionId}/reverse`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ reason, idempotencyKey: key });
}

test("integration: D04 production reversal restores exact stock/value once and preserves immutable history", async () => {
  const owner = await registerTenant();
  const ctx = await setupReversibleProduction(owner, "success");

  const beforeMaterial = await prisma.materialStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_materialId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        materialId: ctx.material.id
      }
    }
  });
  const beforeFinished = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_brickSizeId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        brickSizeId: ctx.brick.id
      }
    }
  });
  const beforeValuation = await prisma.$queryRaw<Array<{ inventoryValue: unknown; averageUnitCost: unknown }>>`
    SELECT "inventoryValue", "averageUnitCost"
    FROM "MaterialInventoryValuation"
    WHERE "tenantId" = ${owner.tenantId}::uuid
      AND "plantId" = ${ctx.plant.id}::uuid
      AND "materialId" = ${ctx.material.id}::uuid
    LIMIT 1
  `;
  assert.ok(beforeValuation[0]);
  assert.equal(String(beforeMaterial.currentQuantity), "80");
  assert.equal(String(beforeFinished.availableQuantity), "100");
  assert.equal(String(beforeValuation[0].inventoryValue), "800");

  const key = `d04-reverse-${Date.now()}`;
  const result = await reverse(owner, ctx.productionId, key);
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.equal(result.body.data.reused, false);
  assert.equal(result.body.data.production.status, "REVERSED");

  const production = await prisma.production.findUniqueOrThrow({ where: { id: ctx.productionId } });
  assert.equal(production.status, "REVERSED");
  assert.equal(production.reversalIdempotencyKey, key);
  assert.ok(production.reversedAt);
  assert.equal(production.reversalReason, "Incorrect production entry");

  const material = await prisma.materialStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_materialId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        materialId: ctx.material.id
      }
    }
  });
  const finished = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_brickSizeId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        brickSizeId: ctx.brick.id
      }
    }
  });
  const valuation = await prisma.$queryRaw<Array<{ inventoryValue: unknown; averageUnitCost: unknown }>>`
    SELECT "inventoryValue", "averageUnitCost"
    FROM "MaterialInventoryValuation"
    WHERE "tenantId" = ${owner.tenantId}::uuid
      AND "plantId" = ${ctx.plant.id}::uuid
      AND "materialId" = ${ctx.material.id}::uuid
    LIMIT 1
  `;
  assert.ok(valuation[0]);

  assert.equal(String(material.currentQuantity), "100");
  assert.equal(String(finished.availableQuantity), "0");
  assert.equal(String(valuation[0].inventoryValue), "1000");
  assert.equal(String(valuation[0].averageUnitCost), "10");

  const rawReversalLedgers = await prisma.materialStockLedger.findMany({
    where: {
      tenantId: owner.tenantId,
      referenceId: ctx.productionId,
      ledgerType: "PRODUCTION_REVERSAL_IN"
    }
  });
  assert.equal(rawReversalLedgers.length, 1);
  assert.equal(String(rawReversalLedgers[0].quantity), "20");

  const valueReversalLedgers = await prisma.$queryRaw<Array<{ valueDelta: unknown }>>`
    SELECT "valueDelta"
    FROM "InventoryValueLedger"
    WHERE "tenantId" = ${owner.tenantId}::uuid
      AND "referenceId" = ${ctx.productionId}::uuid
      AND "movementType" = 'PRODUCTION_REVERSAL_IN'
  `;
  assert.equal(valueReversalLedgers.length, 1);
  assert.equal(String(valueReversalLedgers[0].valueDelta), "200");

  const finishedReversalLedgers = await prisma.productionLedger.findMany({
    where: {
      tenantId: owner.tenantId,
      referenceId: ctx.productionId,
      ledgerType: "PRODUCTION_REVERSAL"
    }
  });
  assert.equal(finishedReversalLedgers.length, 1);
  assert.equal(String(finishedReversalLedgers[0].quantity), "100");

  const cost = await prisma.productionCostSnapshot.findUniqueOrThrow({
    where: { productionId: ctx.productionId }
  });
  assert.ok(cost.reversedAt);
  assert.equal(cost.reversalReason, "Incorrect production entry");
  assert.equal(String(cost.totalMaterialCost), "200");

  const replay = await reverse(owner, ctx.productionId, key);
  assert.equal(replay.status, 200, JSON.stringify(replay.body));
  assert.equal(replay.body.data.reused, true);

  assert.equal(
    await prisma.materialStockLedger.count({
      where: { tenantId: owner.tenantId, referenceId: ctx.productionId, ledgerType: "PRODUCTION_REVERSAL_IN" }
    }),
    1
  );
  assert.equal(
    await prisma.productionLedger.count({
      where: { tenantId: owner.tenantId, referenceId: ctx.productionId, ledgerType: "PRODUCTION_REVERSAL" }
    }),
    1
  );

  const secondKey = await reverse(owner, ctx.productionId, `d04-other-${Date.now()}`);
  assert.equal(secondKey.status, 409, JSON.stringify(secondKey.body));
  assert.equal(secondKey.body.error.code, "PRODUCTION_ALREADY_REVERSED");
});

test("integration: D04 reversal is Owner/Manager-only and tenant scoped", async () => {
  const owner = await registerTenant();
  const ctx = await setupReversibleProduction(owner, "rbac");

  const role = await prisma.role.findFirstOrThrow({
    where: { tenantId: owner.tenantId, name: "Supervisor" }
  });
  const mobile = `9${Math.floor(100000000 + Math.random() * 900000000)}`;
  const password = "Password@123";
  const supervisor = await prisma.user.create({
    data: {
      tenantId: owner.tenantId,
      fullName: "D04 Supervisor",
      mobile,
      passwordHash: await hashPassword(password),
      roleId: role.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({
    data: { tenantId: owner.tenantId, userId: supervisor.id, plantId: ctx.plant.id, isActive: true }
  });
  const login = await owner.request.post("/api/v1/auth/login").send({ identifier: mobile, password });
  assert.equal(login.status, 200, JSON.stringify(login.body));

  const denied = await owner.request
    .post(`/api/v1/productions/${ctx.productionId}/reverse`)
    .set("Authorization", `Bearer ${login.body.data.accessToken}`)
    .send({ reason: "Supervisor should not reverse", idempotencyKey: `d04-sup-${Date.now()}` });
  assert.equal(denied.status, 403, JSON.stringify(denied.body));

  const foreign = await registerTenant();
  const crossTenant = await reverse(foreign, ctx.productionId, `d04-cross-${Date.now()}`);
  assert.equal(crossTenant.status, 404, JSON.stringify(crossTenant.body));
});

test("integration: D05 sale, damage and decrement adjustment block reversal", async () => {
  const owner = await registerTenant();

  const saleCtx = await setupReversibleProduction(owner, "sale");
  const sale = await saleOne(owner, saleCtx, "sale");
  assert.equal(sale.status, 201, JSON.stringify(sale.body));
  const saleConflict = await reverse(owner, saleCtx.productionId, `d05-sale-reverse-${Date.now()}`);
  assert.equal(saleConflict.status, 409, JSON.stringify(saleConflict.body));
  assert.equal(saleConflict.body.error.code, "PRODUCTION_REVERSAL_STOCK_CONFLICT");

  const damageCtx = await setupReversibleProduction(owner, "damage");
  const damage = await owner.request
    .post("/api/v1/damaged-bricks")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: damageCtx.plant.id,
      brickSizeId: damageCtx.brick.id,
      quantity: 1,
      reason: "PRODUCTION_DEFECT",
      idempotencyKey: `d05-damage-${Date.now()}`
    });
  assert.equal(damage.status, 201, JSON.stringify(damage.body));
  const damageConflict = await reverse(owner, damageCtx.productionId, `d05-damage-reverse-${Date.now()}`);
  assert.equal(damageConflict.status, 409, JSON.stringify(damageConflict.body));
  assert.equal(damageConflict.body.error.code, "PRODUCTION_REVERSAL_STOCK_CONFLICT");

  const adjustmentCtx = await setupReversibleProduction(owner, "adjustment");
  const adjustment = await owner.request
    .post("/api/v1/production-ledger/adjustments")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: adjustmentCtx.plant.id,
      brickSizeId: adjustmentCtx.brick.id,
      adjustmentType: "DECREMENT",
      quantity: 1,
      reason: "COUNT_FIX",
      idempotencyKey: `d05-adjust-${Date.now()}`
    });
  assert.equal(adjustment.status, 201, JSON.stringify(adjustment.body));
  const adjustmentConflict = await reverse(owner, adjustmentCtx.productionId, `d05-adjust-reverse-${Date.now()}`);
  assert.equal(adjustmentConflict.status, 409, JSON.stringify(adjustmentConflict.body));
  assert.equal(adjustmentConflict.body.error.code, "PRODUCTION_REVERSAL_STOCK_CONFLICT");
});

test("integration: D05 concurrent reversal requests create one compensating set", async () => {
  const owner = await registerTenant();
  const ctx = await setupReversibleProduction(owner, "concurrent-reverse");

  const key = `d05-concurrent-same-${Date.now()}`;
  const [a, b] = await Promise.all([
    reverse(owner, ctx.productionId, key),
    reverse(owner, ctx.productionId, key)
  ]);

  assert.deepEqual([a.status, b.status].sort(), [200, 200]);
  assert.equal(
    await prisma.productionLedger.count({
      where: { tenantId: owner.tenantId, referenceId: ctx.productionId, ledgerType: "PRODUCTION_REVERSAL" }
    }),
    1
  );
  assert.equal(
    await prisma.materialStockLedger.count({
      where: { tenantId: owner.tenantId, referenceId: ctx.productionId, ledgerType: "PRODUCTION_REVERSAL_IN" }
    }),
    1
  );
});

test("integration: D05 sale-vs-reversal race has one valid winner and no negative stock", async () => {
  const owner = await registerTenant();
  const ctx = await setupReversibleProduction(owner, "race");
  const customer = await createCustomer(owner.tenantId, "race");

  const saleRequest = owner.request
    .post("/api/v1/sales")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: ctx.plant.id,
      customerId: customer.id,
      salesDate: new Date().toISOString(),
      idempotencyKey: `d05-race-sale-${Date.now()}`,
      invoiceType: "NON_GST",
      receivedAmount: 0,
      transportCharge: 0,
      items: [{ brickSizeId: ctx.brick.id, quantity: 100, rate: 1 }]
    });

  const reversalRequest = reverse(owner, ctx.productionId, `d05-race-reversal-${Date.now()}`);

  const [sale, reversal] = await Promise.all([saleRequest, reversalRequest]);
  const saleSucceeded = sale.status === 201;
  const reversalSucceeded = reversal.status === 200;

  assert.notEqual(saleSucceeded && reversalSucceeded, true, "sale and full production reversal cannot both win");
  assert.equal(saleSucceeded || reversalSucceeded, true, JSON.stringify({ sale: sale.body, reversal: reversal.body }));

  const stock = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_brickSizeId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        brickSizeId: ctx.brick.id
      }
    }
  });
  assert.ok(stock.availableQuantity.gte(0));

  const production = await prisma.production.findUniqueOrThrow({ where: { id: ctx.productionId } });
  if (reversalSucceeded) {
    assert.equal(production.status, "REVERSED");
    assert.equal(String(stock.availableQuantity), "0");
  } else {
    assert.equal(production.status, "POSTED");
    assert.equal(reversal.status, 409);
    assert.equal(reversal.body.error.code, "PRODUCTION_REVERSAL_STOCK_CONFLICT");
  }
});

test("integration: D05 reversal failure rolls back every compensating mutation", async () => {
  const owner = await registerTenant();
  const ctx = await setupReversibleProduction(owner, "rollback");

  const originalValueRows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "InventoryValueLedger"
    WHERE "tenantId" = ${owner.tenantId}::uuid
      AND "referenceId" = ${ctx.productionId}::uuid
      AND "movementType" = 'PRODUCTION_OUT'
  `;
  assert.equal(originalValueRows.length, 1);
  await prisma.$executeRaw`
    DELETE FROM "InventoryValueLedger"
    WHERE "id" = ${originalValueRows[0].id}::uuid
  `;

  const beforeMaterial = await prisma.materialStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_materialId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        materialId: ctx.material.id
      }
    }
  });
  const beforeFinished = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_brickSizeId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        brickSizeId: ctx.brick.id
      }
    }
  });

  const failed = await reverse(owner, ctx.productionId, `d05-rollback-${Date.now()}`);
  assert.notEqual(failed.status, 200);

  const afterMaterial = await prisma.materialStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_materialId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        materialId: ctx.material.id
      }
    }
  });
  const afterFinished = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: {
      tenantId_plantId_brickSizeId: {
        tenantId: owner.tenantId,
        plantId: ctx.plant.id,
        brickSizeId: ctx.brick.id
      }
    }
  });
  const production = await prisma.production.findUniqueOrThrow({ where: { id: ctx.productionId } });

  assert.equal(String(afterMaterial.currentQuantity), String(beforeMaterial.currentQuantity));
  assert.equal(String(afterFinished.availableQuantity), String(beforeFinished.availableQuantity));
  assert.equal(production.status, "POSTED");
  assert.equal(
    await prisma.productionLedger.count({
      where: { tenantId: owner.tenantId, referenceId: ctx.productionId, ledgerType: "PRODUCTION_REVERSAL" }
    }),
    0
  );
  assert.equal(
    await prisma.materialStockLedger.count({
      where: { tenantId: owner.tenantId, referenceId: ctx.productionId, ledgerType: "PRODUCTION_REVERSAL_IN" }
    }),
    0
  );
});


test("integration: D06 Correct Entry requires reversed source, creates a new linked production, and preserves replay", async () => {
  const owner = await registerTenant();
  const ctx = await setupReversibleProduction(owner, "correct");

  const basePayload = {
    plantId: ctx.plant.id,
    brickSizeId: ctx.brick.id,
    productionDate: new Date().toISOString(),
    quantityProduced: 110,
    materialConsumptions: [{
      materialId: ctx.material.id,
      unitId: ctx.unit.id,
      quantityConsumed: 22,
      calculatedQuantity: 22
    }]
  };

  const beforeReverse = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...basePayload,
      correctionOfProductionId: ctx.productionId,
      idempotencyKey: `d06-before-reverse-${Date.now()}`
    });
  assert.equal(beforeReverse.status, 409, JSON.stringify(beforeReverse.body));
  assert.equal(beforeReverse.body.error.code, "PRODUCTION_CORRECTION_SOURCE_NOT_REVERSED");

  const reversal = await reverse(owner, ctx.productionId, `d06-reverse-${Date.now()}`);
  assert.equal(reversal.status, 200, JSON.stringify(reversal.body));

  const correctionKey = `d06-correct-${Date.now()}`;
  const corrected = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...basePayload,
      correctionOfProductionId: ctx.productionId,
      idempotencyKey: correctionKey
    });
  assert.equal(corrected.status, 201, JSON.stringify(corrected.body));

  const original = await prisma.production.findUniqueOrThrow({ where: { id: ctx.productionId } });
  const newProduction = await prisma.production.findUniqueOrThrow({
    where: { id: corrected.body.data.id }
  });
  assert.equal(original.status, "REVERSED");
  assert.equal(newProduction.status, "POSTED");
  assert.equal(newProduction.correctionOfProductionId, original.id);
  assert.notEqual(newProduction.id, original.id);
  assert.equal(String(original.quantityProduced), "100");
  assert.equal(String(newProduction.quantityProduced), "110");

  const replay = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...basePayload,
      correctionOfProductionId: ctx.productionId,
      idempotencyKey: correctionKey
    });
  assert.equal(replay.status, 200, JSON.stringify(replay.body));
  assert.equal(replay.body.data.id, newProduction.id);

  const duplicateCorrection = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...basePayload,
      correctionOfProductionId: ctx.productionId,
      idempotencyKey: `d06-second-${Date.now()}`
    });
  assert.equal(duplicateCorrection.status, 409, JSON.stringify(duplicateCorrection.body));
  assert.equal(duplicateCorrection.body.error.code, "PRODUCTION_CORRECTION_ALREADY_EXISTS");

  const detail = await owner.request
    .get(`/api/v1/productions/${ctx.productionId}`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  assert.equal(detail.body.data.correction.id, newProduction.id);
});

test("integration: D06 correction source must be same tenant and same plant", async () => {
  const owner = await registerTenant();
  const a = await setupReversibleProduction(owner, "corr-a");
  const b = await setupReversibleProduction(owner, "corr-b");

  const reverseA = await reverse(owner, a.productionId, `d06-rev-a-${Date.now()}`);
  assert.equal(reverseA.status, 200, JSON.stringify(reverseA.body));

  const crossPlant = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: b.plant.id,
      brickSizeId: b.brick.id,
      productionDate: new Date().toISOString(),
      quantityProduced: 10,
      correctionOfProductionId: a.productionId,
      idempotencyKey: `d06-cross-plant-${Date.now()}`,
      materialConsumptions: [{
        materialId: b.material.id,
        unitId: b.unit.id,
        quantityConsumed: 1,
        calculatedQuantity: 1
      }]
    });
  assert.equal(crossPlant.status, 404, JSON.stringify(crossPlant.body));
  assert.equal(crossPlant.body.error.code, "PRODUCTION_CORRECTION_SOURCE_NOT_FOUND");

  const foreign = await registerTenant();
  const foreignCtx = await setupReversibleProduction(foreign, "foreign-corr");
  const reverseForeign = await reverse(foreign, foreignCtx.productionId, `d06-foreign-rev-${Date.now()}`);
  assert.equal(reverseForeign.status, 200, JSON.stringify(reverseForeign.body));

  const crossTenant = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: b.plant.id,
      brickSizeId: b.brick.id,
      productionDate: new Date().toISOString(),
      quantityProduced: 10,
      correctionOfProductionId: foreignCtx.productionId,
      idempotencyKey: `d06-cross-tenant-${Date.now()}`,
      materialConsumptions: [{
        materialId: b.material.id,
        unitId: b.unit.id,
        quantityConsumed: 1,
        calculatedQuantity: 1
      }]
    });
  assert.equal(crossTenant.status, 404, JSON.stringify(crossTenant.body));
  assert.equal(crossTenant.body.error.code, "PRODUCTION_CORRECTION_SOURCE_NOT_FOUND");
});
