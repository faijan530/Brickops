import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant, createVendor } from "../helpers/vendor-test.utils";
import { MaterialStockService } from "../../src/modules/material-stock/service/material-stock.service";

async function setupMaterialStockContext(tenantId: string, userId: string) {
  const plant = await prisma.plant.create({
    data: {
      tenantId,
      name: `Rate Plant ${Date.now()}-${Math.random()}`,
      address: "A",
      state: "MP",
      district: "Rewa",
      status: "ACTIVE"
    }
  });

  const unit = await prisma.unit.create({
    data: { tenantId, name: `Rate Bag ${Date.now()}`, code: `RB${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" }
  });

  const material = await prisma.materialType.create({
    data: { tenantId, name: `Rate Cement ${Date.now()}`, unitId: unit.id, status: "ACTIVE" }
  });

  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });

  return { plant, unit, material };
}

test("integration: material stock rate modification", async (t) => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `Rate Vendor ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;

  const { plant, unit, material } = await setupMaterialStockContext(tenantId, userId);

  // 1. Setup a purchase to initialize material stock and store a historical rate
  const purchasePayload = {
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 10,
    rate: 150.00,
    transportCost: 0,
    paymentStatus: "DUE",
    paidAmount: 0,
    purchaseDate: new Date().toISOString(),
    idempotencyKey: `idem-rate-init-${Date.now()}`
  };

  const purchaseRes = await request
    .post("/api/v1/material-purchases")
    .set("Authorization", `Bearer ${token}`)
    .send(purchasePayload);
  assert.equal(purchaseRes.status, 201);
  const purchaseId = purchaseRes.body.data.id as string;

  // Let's get the material stock record that was created
  const stock = await prisma.materialStock.findFirstOrThrow({
    where: { tenantId, plantId: plant.id, materialId: material.id }
  });
  assert.equal(stock.unitRate, null); // custom unit rate is initially null

  // Ensure dashboard cache exists to check if it gets cleared
  await prisma.dashboardCache.create({
    data: {
      tenantId,
      userId,
      dashboardType: "INVENTORY",
      cachePayload: { test: true } as never,
      expiresAt: new Date(Date.now() + 600000)
    }
  });

  await t.test("Valid Rate Update: custom rate set, dashboard cache cleared, audit logged, historical remains unchanged", async () => {
    const response = await request
      .post(`/api/v1/material-stock/${stock.id}/rate`)
      .set("Authorization", `Bearer ${token}`)
      .send({ unitRate: 200.50, reason: "Supplier price renegotiation" });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.unitRate, "200.5");

    // Verify rate in database
    const dbStock = await prisma.materialStock.findUniqueOrThrow({ where: { id: stock.id } });
    assert.equal(Number(dbStock.unitRate), 200.50);

    // Verify inventory value recalculation (Quantity 10 * 200.50 = 2005.00)
    const expectedVal = 10 * 200.50;
    // Current inventory value calculations inside the test assert
    const currentQty = Number(dbStock.currentQuantity);
    assert.equal(currentQty, 10);
    assert.equal(currentQty * Number(dbStock.unitRate), expectedVal);

    // Verify dashboard cache cleared
    const cacheCount = await prisma.dashboardCache.count({ where: { tenantId } });
    assert.equal(cacheCount, 0);

    // Verify audit entry integrity
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { tenantId, action: "MATERIAL_UNIT_RATE_UPDATED", entityId: stock.id }
    });
    const oldValObj = audit.oldValue as any;
    const newValObj = audit.newValue as any;
    assert.equal(oldValObj.unitRate, null);
    assert.equal(oldValObj.inventoryValue, "0.00");
    assert.equal(newValObj.unitRate, "200.5");
    assert.equal(newValObj.inventoryValue, "2005.00");
    assert.equal(newValObj.reason, "Supplier price renegotiation");
    assert.equal(newValObj.plantId, plant.id);
    assert.equal(newValObj.materialId, material.id);
    assert.equal(newValObj.affectedInventoryValue, "2005.00");

    // Verify historical purchase rate remains unchanged
    const histPurchase = await prisma.materialPurchase.findUniqueOrThrow({ where: { id: purchaseId } });
    assert.equal(Number(histPurchase.rate), 150.00);
  });

  await t.test("Zero rate is allowed", async () => {
    const response = await request
      .post(`/api/v1/material-stock/${stock.id}/rate`)
      .set("Authorization", `Bearer ${token}`)
      .send({ unitRate: 0, reason: "Promotional free raw material" });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.unitRate, "0");

    const dbStock = await prisma.materialStock.findUniqueOrThrow({ where: { id: stock.id } });
    assert.equal(Number(dbStock.unitRate), 0);
  });

  await t.test("Invalid or negative rate is rejected", async () => {
    // Negative rate
    const resNeg = await request
      .post(`/api/v1/material-stock/${stock.id}/rate`)
      .set("Authorization", `Bearer ${token}`)
      .send({ unitRate: -5, reason: "Negative check" });
    assert.equal(resNeg.status, 422);

    // Missing reason
    const resNoReason = await request
      .post(`/api/v1/material-stock/${stock.id}/rate`)
      .set("Authorization", `Bearer ${token}`)
      .send({ unitRate: 150.00 });
    assert.equal(resNoReason.status, 422);
  });

  await t.test("Permission failure: Workers cannot update rate", async () => {
    const bcrypt = require("bcryptjs");
    const workerRole = await prisma.role.create({ data: { tenantId, name: "Worker", permissions: {} } });
    const mobile = "7" + Math.floor(100000000 + Math.random() * 900000000).toString();
    await prisma.user.create({
      data: {
        tenantId,
        fullName: "Rate Worker",
        mobile,
        passwordHash: await bcrypt.hash("Password@123", 10),
        roleId: workerRole.id
      }
    });

    const loginRes = await request.post("/api/v1/auth/login").send({ identifier: mobile, password: "Password@123" });
    const workerToken = loginRes.body.data.accessToken;

    const response = await request
      .post(`/api/v1/material-stock/${stock.id}/rate`)
      .set("Authorization", `Bearer ${workerToken}`)
      .send({ unitRate: 180, reason: "Unauthorized attempt" });

    assert.equal(response.status, 403);
  });

  await t.test("Tenant isolation & plant access isolation", async () => {
    const { token: tokenB, tenantId: tenantB, userId: userB } = await registerTenant();

    // Tenant B attempts to update Tenant A's stock -> 404/403
    const resOtherTenant = await request
      .post(`/api/v1/material-stock/${stock.id}/rate`)
      .set("Authorization", `Bearer ${tokenB}`)
      .send({ unitRate: 180, reason: "Cross tenant attempt" });
    assert.ok(resOtherTenant.status === 404 || resOtherTenant.status === 403);

    // User A has no access to Tenant A's plant if userPlant record is inactive or missing
    const deniedPlant = await prisma.plant.create({
      data: {
        tenantId,
        name: `Denied Plant ${Date.now()}`,
        address: "A",
        state: "MP",
        district: "Rewa",
        status: "ACTIVE"
      }
    });
    // Create stock row for deniedPlant
    const deniedStock = await prisma.materialStock.create({
      data: {
        tenantId,
        plantId: deniedPlant.id,
        materialId: material.id,
        unitId: unit.id,
        currentQuantity: 10
      }
    });

    // Attempt to update deniedStock (user has no plant access to deniedPlant)
    const resNoPlantAccess = await request
      .post(`/api/v1/material-stock/${deniedStock.id}/rate`)
      .set("Authorization", `Bearer ${token}`)
      .send({ unitRate: 190, reason: "No plant access" });
    assert.equal(resNoPlantAccess.status, 403);
  });

  await t.test("Transaction rollback on audit log insertion failure", async () => {
    // Record current rate to ensure it doesn't change
    const oldStock = await prisma.materialStock.findUniqueOrThrow({ where: { id: stock.id } });
    const oldRateVal = oldStock.unitRate;

    const service = new MaterialStockService();
    const originalTransaction = prisma.$transaction;
    (prisma as any).$transaction = async (callback: any, options?: any) => {
      return originalTransaction.call(prisma, async (tx: any) => {
        const txProxy = new Proxy(tx, {
          get(target, prop, receiver) {
            if (prop === "auditLog") {
              const auditLog = Reflect.get(target, prop, receiver);
              return new Proxy(auditLog, {
                get(modelTarget, modelProp, modelReceiver) {
                  if (modelProp === "create") {
                    return async () => {
                      throw new Error("Simulated audit log insertion failure");
                    };
                  }
                  return Reflect.get(modelTarget, modelProp, modelReceiver);
                }
              });
            }
            return Reflect.get(target, prop, receiver);
          }
        });
        return await callback(txProxy);
      }, options);
    };

    try {
      await service.updateRate({
        tenantId,
        userId,
        stockId: stock.id,
        unitRate: 999.99,
        reason: "Test rollback"
      });
      assert.fail("Should have thrown error");
    } catch (err: any) {
      assert.equal(err.message, "Simulated audit log insertion failure");
    } finally {
      prisma.$transaction = originalTransaction;
    }

    // Verify rate in database remained unchanged (rolled back)
    const afterStock = await prisma.materialStock.findUniqueOrThrow({ where: { id: stock.id } });
    assert.equal(String(afterStock.unitRate), String(oldRateVal));
  });
});
