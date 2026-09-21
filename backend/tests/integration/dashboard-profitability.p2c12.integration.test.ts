import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { registerTenant } from "../helpers/vendor-test.utils";

const uniqueMobile = () => "7" + Math.floor(100000000 + Math.random() * 900000000).toString();

async function tokenForRole(input: {
  tenantId: string;
  userId: string;
  roleId: string;
  roleName: string;
}) {
  const session = await prisma.session.create({
    data: {
      tenantId: input.tenantId,
      userId: input.userId,
      refreshTokenId: `profitability-${input.roleName}-${Date.now()}-${Math.random()}`,
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    }
  });
  return signAccessToken({
    sub: input.userId,
    tenantId: input.tenantId,
    roleId: input.roleId,
    roleName: input.roleName,
    sessionId: session.id
  });
}

test("integration: P2C-12 operating profitability excludes GST/purchases from profit and enforces plant scope", async () => {
  const owner = await registerTenant();
  const { request, token, tenantId, userId } = owner;
  const now = new Date();

  const plantA = await prisma.plant.create({
    data: {
      tenantId,
      name: `Profit Plant A ${Date.now()}`,
      address: "Profitability Plant A Industrial Area",
      state: "Madhya Pradesh",
      district: "Rewa",
      status: "ACTIVE"
    }
  });
  const plantB = await prisma.plant.create({
    data: {
      tenantId,
      name: `Profit Plant B ${Date.now()}`,
      address: "Profitability Plant B Industrial Area",
      state: "Madhya Pradesh",
      district: "Satna",
      status: "ACTIVE"
    }
  });

  const customer = await prisma.customer.create({
    data: { tenantId, name: `Profit Customer ${Date.now()}` }
  });
  const brick = await prisma.brickSize.create({
    data: {
      tenantId,
      name: `Profit Brick ${Date.now()}`,
      sizeLabel: "230x110x75 mm",
      status: "ACTIVE"
    }
  });

  // GST-inclusive billed amount is ₹118,000, but profitability revenue must be the ₹100,000 taxable value.
  const sale = await prisma.sale.create({
    data: {
      tenantId,
      plantId: plantA.id,
      customerId: customer.id,
      salesStatus: "COMPLETED",
      paymentStatus: "DUE",
      invoiceType: "GST",
      invoiceNumber: `P2C12-PROFIT-${Date.now()}`,
      salesDate: now,
      subtotalAmount: 100000,
      transportCharge: 0,
      taxableAmount: 100000,
      gstAmount: 18000,
      totalAmount: 118000,
      paidAmount: 0,
      dueAmount: 118000,
      createdBy: userId
    }
  });
  await prisma.saleItem.create({
    data: {
      tenantId,
      saleId: sale.id,
      brickSizeId: brick.id,
      quantity: 10,
      rate: 10000,
      amount: 100000
    }
  });

  // Full brick-cost coverage can still be lower-confidence when the immutable
  // production snapshot says its source inventory valuation was not trusted.
  const production = await prisma.production.create({
    data: {
      tenantId,
      plantId: plantA.id,
      brickSizeId: brick.id,
      productionDate: now,
      quantityProduced: 10,
      createdBy: userId
    }
  });
  await prisma.productionCostSnapshot.create({
    data: {
      tenantId,
      productionId: production.id,
      totalMaterialCost: 1000,
      costPerBrick: 100,
      materialBreakdown: [
        {
          materialId: "test-material",
          quantityConsumed: "10",
          unitRate: "100",
          lineCost: "1000",
          costMethod: "OPENING_BALANCE_FALLBACK",
          costTrusted: false
        }
      ] as never
    }
  });

  const expenseCategory = await prisma.expenseCategory.create({
    data: { tenantId, name: `Profitability Expense ${Date.now()}`, status: "ACTIVE" }
  });
  await prisma.expense.create({
    data: {
      tenantId,
      plantId: plantA.id,
      categoryId: expenseCategory.id,
      amount: 10000,
      expenseDate: now,
      status: "ACTIVE",
      createdBy: userId
    }
  });

  const vendor = await prisma.vendor.create({
    data: { tenantId, name: `Profit Vendor ${Date.now()}` }
  });
  const unit = await prisma.unit.create({
    data: { tenantId, name: `Profit Unit ${Date.now()}`, code: `PU${Date.now()}`, status: "ACTIVE" }
  });
  const material = await prisma.materialType.create({
    data: {
      tenantId,
      name: `Profit Material ${Date.now()}`,
      unitId: unit.id,
      status: "ACTIVE"
    }
  });
  await prisma.materialPurchase.create({
    data: {
      tenantId,
      plantId: plantA.id,
      vendorId: vendor.id,
      materialId: material.id,
      unitId: unit.id,
      quantity: 100,
      rate: 800,
      materialAmount: 80000,
      transportCost: 0,
      totalAmount: 80000,
      paymentStatus: "DUE",
      paidAmount: 0,
      dueAmount: 80000,
      purchaseDate: now,
      createdBy: userId
    }
  });

  // Owner scope remains tenant-wide even when only a subset of UserPlant rows exists.
  // UserPlant is still the access authority for every non-Owner role.
  await prisma.userPlant.upsert({
    where: { userId_plantId: { userId, plantId: plantA.id } },
    create: { tenantId, userId, plantId: plantA.id, isActive: true },
    update: { isActive: true }
  });

  const ownerUnassignedPlant = await request
    .get(`/api/v1/dashboard/profitability?plantId=${plantB.id}&period=TODAY`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(ownerUnassignedPlant.status, 200);

  const ownerProfit = await request
    .get(`/api/v1/dashboard/profitability?plantId=${plantA.id}&period=TODAY`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(ownerProfit.status, 200);
  assert.equal(ownerProfit.body.data.summary.netSalesRevenue, 100000);
  assert.equal(ownerProfit.body.data.summary.billedAmount, 118000);
  assert.equal(ownerProfit.body.data.summary.gstCollected, 18000);
  assert.equal(ownerProfit.body.data.summary.purchaseSpend, 80000);
  assert.equal(ownerProfit.body.data.summary.operatingExpenses, 10000);
  assert.equal(ownerProfit.body.data.summary.productionMaterialCostIncurred, 1000);
  assert.equal(ownerProfit.body.data.summary.estimatedBrickMaterialCogs, 1000);
  // Purchase spend is inventory acquisition, not direct COGS: ₹100,000 revenue - ₹1,000 estimated brick COGS - ₹10,000 expense = ₹89,000.
  assert.equal(ownerProfit.body.data.summary.estimatedOperatingProfit, 89000);
  assert.equal(ownerProfit.body.data.summary.operatingMarginPct, 89);
  assert.equal(ownerProfit.body.data.summary.brickCostCoveragePct, 100);
  assert.equal(ownerProfit.body.data.summary.brickCostUntrustedSnapshotCount, 1);
  assert.equal(ownerProfit.body.data.summary.confidence, "PARTIAL");
  assert.equal(ownerProfit.body.data.metadata.methodology, "ESTIMATED_OPERATING_PROFITABILITY_V1");
  assert.ok(ownerProfit.body.data.summary.warnings.includes("NOT_STATUTORY_PNL"));
  assert.ok(ownerProfit.body.data.summary.warnings.includes("BRICK_COST_SNAPSHOT_UNTRUSTED"));

  const allPlants = await request
    .get("/api/v1/dashboard/profitability?period=TODAY")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(allPlants.status, 200);
  assert.ok(allPlants.body.data.plants.some((row: any) => row.plant.id === plantA.id));
  assert.ok(allPlants.body.data.plants.some((row: any) => row.plant.id === plantB.id));

  const managerRole = await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Manager" } });
  const manager = await prisma.user.create({
    data: {
      tenantId,
      fullName: "Profitability Manager",
      mobile: uniqueMobile(),
      passwordHash: "not-used-in-test",
      roleId: managerRole.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({ data: { tenantId, userId: manager.id, plantId: plantA.id, isActive: true } });
  const managerToken = await tokenForRole({ tenantId, userId: manager.id, roleId: managerRole.id, roleName: "Manager" });

  const managerAllowed = await request
    .get("/api/v1/dashboard/profitability?period=TODAY")
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(managerAllowed.status, 200);
  assert.equal(managerAllowed.body.data.plants.length, 1);
  assert.equal(managerAllowed.body.data.plants[0].plant.id, plantA.id);

  const managerIdor = await request
    .get(`/api/v1/dashboard/profitability?plantId=${plantB.id}&period=TODAY`)
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(managerIdor.status, 403);
  assert.equal(managerIdor.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const supervisorRole = await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Supervisor" } });
  const supervisor = await prisma.user.create({
    data: {
      tenantId,
      fullName: "Profitability Supervisor",
      mobile: uniqueMobile(),
      passwordHash: "not-used-in-test",
      roleId: supervisorRole.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({ data: { tenantId, userId: supervisor.id, plantId: plantA.id, isActive: true } });
  const supervisorToken = await tokenForRole({ tenantId, userId: supervisor.id, roleId: supervisorRole.id, roleName: "Supervisor" });

  const supervisorForbidden = await request
    .get(`/api/v1/dashboard/profitability?plantId=${plantA.id}&period=TODAY`)
    .set("Authorization", `Bearer ${supervisorToken}`);
  assert.equal(supervisorForbidden.status, 403);
});
