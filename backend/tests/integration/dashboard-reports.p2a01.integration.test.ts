import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { randomMobile, registerTenant } from "../helpers/vendor-test.utils";

async function roleToken(input: { tenantId: string; ownerUserId: string; roleName: "Accountant" | "Supervisor"; plantId?: string }) {
  const role = await prisma.role.findFirstOrThrow({ where: { tenantId: input.tenantId, name: input.roleName } });
  const owner = await prisma.user.findUniqueOrThrow({ where: { id: input.ownerUserId } });
  const user = await prisma.user.create({
    data: {
      tenantId: input.tenantId,
      fullName: `${input.roleName} P2A Report Test`,
      mobile: randomMobile(),
      passwordHash: owner.passwordHash,
      roleId: role.id,
      status: "ACTIVE"
    }
  });
  if (input.plantId) {
    await prisma.userPlant.create({ data: { tenantId: input.tenantId, userId: user.id, plantId: input.plantId, isActive: true } });
  }
  const session = await prisma.session.create({
    data: {
      tenantId: input.tenantId,
      userId: user.id,
      refreshTokenId: randomUUID(),
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    }
  });
  return {
    user,
    token: signAccessToken({ sub: user.id, tenantId: input.tenantId, roleId: role.id, roleName: input.roleName, sessionId: session.id })
  };
}

async function seed() {
  const ctx = await registerTenant();
  const reportPlan = await prisma.saasPlan.findUnique({ where: { code: "PRO" }, select: { id: true } });
  if (!reportPlan) throw new Error("PRO plan seed is required for report integration tests");
  await prisma.tenantSubscription.update({ where: { tenantId: ctx.tenantId }, data: { planId: reportPlan.id } });

  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const [plantA, plantB] = await Promise.all([
    prisma.plant.create({ data: { tenantId: ctx.tenantId, name: `P2A A ${suffix}`, address: "A", state: "MP", district: "Singrauli", status: "ACTIVE" } }),
    prisma.plant.create({ data: { tenantId: ctx.tenantId, name: `P2A B ${suffix}`, address: "B", state: "MP", district: "Singrauli", status: "ACTIVE" } })
  ]);
  const unit = await prisma.unit.create({ data: { tenantId: ctx.tenantId, name: `Bag ${suffix}`, code: `U${suffix.slice(-6)}`, status: "ACTIVE" } });
  const material = await prisma.materialType.create({ data: { tenantId: ctx.tenantId, name: `Cement ${suffix}`, unitId: unit.id, status: "ACTIVE" } });
  const brick = await prisma.brickSize.create({ data: { tenantId: ctx.tenantId, name: `Brick ${suffix}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const customer = await prisma.customer.create({ data: { tenantId: ctx.tenantId, name: `Customer ${suffix}`, mobile: randomMobile(), status: "ACTIVE" } });
  const vendor = await prisma.vendor.create({ data: { tenantId: ctx.tenantId, name: `Vendor ${suffix}`, mobile: randomMobile(), status: "ACTIVE" } });
  const now = new Date();
  const from = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const to = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

  const [saleA, saleB] = await Promise.all([
    prisma.sale.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, customerId: customer.id, paymentStatus: "PARTIAL", salesDate: now, subtotalAmount: 1000, taxableAmount: 1000, totalAmount: 1000, paidAmount: 600, dueAmount: 400, createdBy: ctx.userId, idempotencyKey: `report-sale-a-${suffix}` } }),
    prisma.sale.create({ data: { tenantId: ctx.tenantId, plantId: plantB.id, customerId: customer.id, paymentStatus: "PARTIAL", salesDate: now, subtotalAmount: 2000, taxableAmount: 2000, totalAmount: 2000, paidAmount: 1500, dueAmount: 500, createdBy: ctx.userId, idempotencyKey: `report-sale-b-${suffix}` } })
  ]);

  await Promise.all([
    prisma.materialPurchase.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, vendorId: vendor.id, materialId: material.id, unitId: unit.id, quantity: 10, rate: 60, materialAmount: 600, totalAmount: 600, paidAmount: 300, dueAmount: 300, paymentStatus: "PARTIAL", purchaseDate: now, createdBy: ctx.userId, idempotencyKey: `report-purchase-a-${suffix}` } }),
    prisma.materialPurchase.create({ data: { tenantId: ctx.tenantId, plantId: plantB.id, vendorId: vendor.id, materialId: material.id, unitId: unit.id, quantity: 10, rate: 90, materialAmount: 900, totalAmount: 900, paidAmount: 500, dueAmount: 400, paymentStatus: "PARTIAL", purchaseDate: now, createdBy: ctx.userId, idempotencyKey: `report-purchase-b-${suffix}` } }),
    prisma.customerAccountSummary.create({ data: { tenantId: ctx.tenantId, customerId: customer.id, totalSales: 3000, totalReceived: 2100, currentOutstanding: 900, availableAdvance: 50, lastSaleDate: now } }),
    prisma.vendorAccountSummary.create({ data: { tenantId: ctx.tenantId, vendorId: vendor.id, totalPurchase: 1500, totalPaid: 800, currentOutstanding: 700, availableAdvance: 25, lastPurchaseDate: now } }),
    prisma.materialStock.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, materialId: material.id, unitId: unit.id, currentQuantity: 2, lowStockThreshold: 10 } }),
    prisma.materialStock.create({ data: { tenantId: ctx.tenantId, plantId: plantB.id, materialId: material.id, unitId: unit.id, currentQuantity: 3, lowStockThreshold: 10 } }),
    prisma.alert.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, alertType: "LOW_STOCK", referenceType: "MATERIAL", message: "Cement critical", severity: "CRITICAL" } })
  ]);

  const activePayment = await prisma.customerPayment.create({
    data: { tenantId: ctx.tenantId, customerId: customer.id, amount: 700, paymentDate: now, paymentMethod: "UPI", status: "ACTIVE", receivedByUserId: ctx.userId, appliedToOutstanding: 700, idempotencyKey: `report-customer-pay-${suffix}` }
  });
  await prisma.customerPayment.create({
    data: { tenantId: ctx.tenantId, customerId: customer.id, amount: 999, paymentDate: now, paymentMethod: "CASH", status: "REVERSED", receivedByUserId: ctx.userId, appliedToOutstanding: 999, idempotencyKey: `report-reversed-pay-${suffix}` }
  });
  await prisma.customerPaymentAllocation.createMany({
    data: [
      { tenantId: ctx.tenantId, paymentId: activePayment.id, saleId: saleA.id, amount: 300 },
      { tenantId: ctx.tenantId, paymentId: activePayment.id, saleId: saleB.id, amount: 400 }
    ]
  });
  await prisma.vendorPayment.createMany({
    data: [
      { tenantId: ctx.tenantId, plantId: plantA.id, vendorId: vendor.id, amount: 100, paymentDate: now, paymentMethod: "UPI", paidByUserId: ctx.userId, idempotencyKey: `report-vendor-pay-a-${suffix}` },
      { tenantId: ctx.tenantId, plantId: plantB.id, vendorId: vendor.id, amount: 200, paymentDate: now, paymentMethod: "UPI", paidByUserId: ctx.userId, idempotencyKey: `report-vendor-pay-b-${suffix}` }
    ]
  });

  const labour = await prisma.labour.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, name: `Labour ${suffix}`, status: "ACTIVE", openingBalance: 0, createdBy: ctx.userId } });
  await prisma.labourAccountSummary.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, labourId: labour.id, totalWorkAmount: 250, totalPaidAmount: 0, currentOutstanding: 250 } });
  await prisma.labourWorkEntry.createMany({
    data: [
      { tenantId: ctx.tenantId, plantId: plantA.id, labourId: labour.id, workDate: now, entryMode: "CUSTOM_WORK", workType: "CUSTOM", rate: 250, calculatedAmount: 250, finalAmount: 250, status: "ACTIVE", createdBy: ctx.userId, idempotencyKey: `report-lab-active-${suffix}` },
      { tenantId: ctx.tenantId, plantId: plantA.id, labourId: labour.id, workDate: now, entryMode: "CUSTOM_WORK", workType: "CUSTOM", rate: 999, calculatedAmount: 999, finalAmount: 999, status: "REVERSED", createdBy: ctx.userId, idempotencyKey: `report-lab-reversed-${suffix}` }
    ]
  });

  const accountant = await roleToken({ tenantId: ctx.tenantId, ownerUserId: ctx.userId, roleName: "Accountant", plantId: plantA.id });
  const supervisor = await roleToken({ tenantId: ctx.tenantId, ownerUserId: ctx.userId, roleName: "Supervisor", plantId: plantA.id });
  const noPlantAccountant = await roleToken({ tenantId: ctx.tenantId, ownerUserId: ctx.userId, roleName: "Accountant" });
  return { ...ctx, plantA, plantB, customer, vendor, accountant, supervisor, noPlantAccountant, from, to };
}

test("P2A-01 reports: owner tenant totals and explicit plant totals use correct financial basis", async () => {
  const ctx = await seed();
  const tenant = await ctx.request.get("/api/v1/reports/financial").set("Authorization", `Bearer ${ctx.token}`);
  assert.equal(tenant.status, 200);
  assert.equal(tenant.body.data.customerOutstanding, 900);
  assert.equal(tenant.body.data.customerAdvance, 50);
  assert.equal(tenant.body.data.vendorPayable, 700);
  assert.equal(tenant.body.data.vendorAdvance, 25);
  assert.equal(tenant.body.data.paymentCollected, 700, "REVERSED customer payment must be excluded");

  const plant = await ctx.request.get(`/api/v1/reports/financial?plantId=${ctx.plantA.id}`).set("Authorization", `Bearer ${ctx.token}`);
  assert.equal(plant.status, 200);
  assert.equal(plant.body.data.customerOutstanding, 400);
  assert.equal(plant.body.data.customerAdvance, null);
  assert.equal(plant.body.data.vendorPayable, 300);
  assert.equal(plant.body.data.vendorAdvance, null);
  assert.equal(plant.body.data.paymentCollected, 300);
  assert.equal(plant.body.data.paymentPaid, 100);
});

test("P2A-01 reports: restricted Accountant cannot see another plant through aggregate or entity reports", async () => {
  const ctx = await seed();
  const auth = { Authorization: `Bearer ${ctx.accountant.token}` };
  const financial = await ctx.request.get("/api/v1/reports/financial").set(auth);
  assert.equal(financial.status, 200);
  assert.equal(financial.body.data.customerOutstanding, 400);
  assert.equal(financial.body.data.vendorPayable, 300);
  assert.equal(financial.body.data.paymentCollected, 300);
  assert.equal(financial.body.data.paymentPaid, 100);
  assert.equal(financial.body.data.scopeBasis, "AUTHORIZED_PLANTS");

  const customers = await ctx.request.get("/api/v1/reports/customers").set(auth);
  assert.equal(customers.status, 200);
  assert.equal(customers.body.data.total, 1);
  assert.equal(customers.body.data.rows[0].currentDue, 400);
  assert.equal(customers.body.data.rows[0].availableAdvance, null);

  const purchases = await ctx.request.get(`/api/v1/reports/purchases?dateFrom=${encodeURIComponent(ctx.from)}&dateTo=${encodeURIComponent(ctx.to)}`).set(auth);
  assert.equal(purchases.status, 200);
  assert.equal(purchases.body.data.total, 1);
  assert.equal(Number(purchases.body.data.rows[0].totalAmount), 600);

  const collections = await ctx.request.get(`/api/v1/reports/collections?dateFrom=${encodeURIComponent(ctx.from)}&dateTo=${encodeURIComponent(ctx.to)}`).set(auth);
  assert.equal(collections.status, 200);
  assert.equal(collections.body.data.total, 1);
  assert.equal(collections.body.data.rows[0].amount, 300);
  assert.equal(collections.body.data.rows[0].attribution, "SCOPED_SALE_ALLOCATION");
});

test("P2A-01 reports: labour report ignores reversed work entry", async () => {
  const ctx = await seed();
  const response = await ctx.request.get(`/api/v1/reports/labour?dateFrom=${encodeURIComponent(ctx.from)}&dateTo=${encodeURIComponent(ctx.to)}&plantId=${ctx.plantA.id}`).set("Authorization", `Bearer ${ctx.token}`);
  assert.equal(response.status, 200);
  assert.equal(response.body.data.total, 1);
  assert.equal(response.body.data.rows[0].workAmountInPeriod, 250);
  assert.equal(response.body.data.rows[0].workEntriesInPeriod, 1);
});

test("P2A-01 dashboard action items are role and plant scoped", async () => {
  const ctx = await seed();
  const owner = await ctx.request.get("/api/v1/dashboard/action-items?period=TODAY").set("Authorization", `Bearer ${ctx.token}`);
  assert.equal(owner.status, 200);
  assert.equal(owner.body.data.lowStock.length, 2);
  assert.equal(owner.body.data.customerDue[0].amount, 900);
  assert.equal(owner.body.data.vendorPayable[0].amount, 700);
  assert.equal(owner.body.data.recentCollections.length, 1, "REVERSED payment must not appear in action items");
  assert.equal(owner.body.data.recentSales.length, 2);

  const supervisor = await ctx.request.get("/api/v1/dashboard/action-items?period=TODAY").set("Authorization", `Bearer ${ctx.supervisor.token}`);
  assert.equal(supervisor.status, 200);
  assert.equal(supervisor.body.data.lowStock.length, 1);
  assert.equal(supervisor.body.data.lowStock[0].plant.id, ctx.plantA.id);
  assert.deepEqual(supervisor.body.data.customerDue, []);
  assert.deepEqual(supervisor.body.data.vendorPayable, []);
  assert.deepEqual(supervisor.body.data.recentSales, []);
  assert.equal(supervisor.body.data.labourOutstanding[0].currentOutstanding, 250);
});

test("P2A-01 reports: export and zero-membership access cannot bypass report authorization", async () => {
  const ctx = await seed();
  const ownerExport = await ctx.request.get("/api/v1/reports/export/pdf?reportType=customers").set("Authorization", `Bearer ${ctx.token}`);
  assert.equal(ownerExport.status, 200);
  assert.match(String(ownerExport.headers["content-type"]), /application\/pdf/);

  const supervisorExport = await ctx.request.get("/api/v1/reports/export/pdf?reportType=customers").set("Authorization", `Bearer ${ctx.supervisor.token}`);
  assert.equal(supervisorExport.status, 403);
  assert.equal(supervisorExport.body.error.code, "REPORT_ACCESS_FORBIDDEN");

  const noPlant = await ctx.request.get("/api/v1/reports/financial").set("Authorization", `Bearer ${ctx.noPlantAccountant.token}`);
  assert.equal(noPlant.status, 403);
  assert.equal(noPlant.body.error.code, "PLANT_ACCESS_REQUIRED");
});
