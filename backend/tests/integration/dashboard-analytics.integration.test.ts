import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { formatDashboardLocalDate } from "../../src/modules/dashboard/utils/dashboard-period";
import { registerTenant } from "../helpers/vendor-test.utils";

async function seedDashboardData() {
  const ctx = await registerTenant();
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const [plantA, plantB] = await Promise.all([
    prisma.plant.create({ data: { tenantId: ctx.tenantId, name: `Dashboard A ${suffix}`, address: "A", state: "MP", district: "Singrauli", status: "ACTIVE" } }),
    prisma.plant.create({ data: { tenantId: ctx.tenantId, name: `Dashboard B ${suffix}`, address: "B", state: "MP", district: "Singrauli", status: "ACTIVE" } })
  ]);
  await prisma.userPlant.createMany({ data: [{ tenantId: ctx.tenantId, userId: ctx.userId, plantId: plantA.id, isActive: true }, { tenantId: ctx.tenantId, userId: ctx.userId, plantId: plantB.id, isActive: true }] });

  const unit = await prisma.unit.create({ data: { tenantId: ctx.tenantId, name: `Bag ${suffix}`, code: `B${suffix.slice(-5)}`, status: "ACTIVE" } });
  const material = await prisma.materialType.create({ data: { tenantId: ctx.tenantId, name: `Cement ${suffix}`, unitId: unit.id, status: "ACTIVE" } });
  const brick = await prisma.brickSize.create({ data: { tenantId: ctx.tenantId, name: `Brick ${suffix}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const customer = await prisma.customer.create({ data: { tenantId: ctx.tenantId, name: `Customer ${suffix}`, status: "ACTIVE" } });
  const vendor = await prisma.vendor.create({ data: { tenantId: ctx.tenantId, name: `Vendor ${suffix}`, status: "ACTIVE" } });
  const category = await prisma.expenseCategory.create({ data: { tenantId: ctx.tenantId, name: `Fuel ${suffix}`, status: "ACTIVE" } });
  const now = new Date();
  const dashboardDate = formatDashboardLocalDate(now);

  await Promise.all([
    prisma.production.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, brickSizeId: brick.id, productionDate: now, quantityProduced: 100, createdBy: ctx.userId, idempotencyKey: `dash-prod-a-${suffix}` } }),
    prisma.production.create({ data: { tenantId: ctx.tenantId, plantId: plantB.id, brickSizeId: brick.id, productionDate: now, quantityProduced: 200, createdBy: ctx.userId, idempotencyKey: `dash-prod-b-${suffix}` } }),
    prisma.finishedGoodsStock.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, brickSizeId: brick.id, availableQuantity: 500, damagedQuantity: 10 } }),
    prisma.finishedGoodsStock.create({ data: { tenantId: ctx.tenantId, plantId: plantB.id, brickSizeId: brick.id, availableQuantity: 700, damagedQuantity: 20 } }),
    prisma.materialStock.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, materialId: material.id, unitId: unit.id, currentQuantity: 2, lowStockThreshold: 10 } }),
    prisma.materialStock.create({ data: { tenantId: ctx.tenantId, plantId: plantB.id, materialId: material.id, unitId: unit.id, currentQuantity: 20, lowStockThreshold: 10 } }),
    prisma.expense.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, categoryId: category.id, amount: 100, expenseDate: now, status: "ACTIVE", createdBy: ctx.userId, idempotencyKey: `dash-exp-a-${suffix}` } }),
    prisma.expense.create({ data: { tenantId: ctx.tenantId, plantId: plantB.id, categoryId: category.id, amount: 200, expenseDate: now, status: "ACTIVE", createdBy: ctx.userId, idempotencyKey: `dash-exp-b-${suffix}` } }),
    prisma.alert.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, alertType: "LOW_STOCK", referenceType: "MATERIAL", message: "Cement low", severity: "CRITICAL" } })
  ]);

  const [saleA, saleB] = await Promise.all([
    prisma.sale.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, customerId: customer.id, paymentStatus: "PARTIAL", salesDate: now, subtotalAmount: 1000, taxableAmount: 1000, totalAmount: 1000, paidAmount: 600, dueAmount: 400, createdBy: ctx.userId, idempotencyKey: `dash-sale-a-${suffix}` } }),
    prisma.sale.create({ data: { tenantId: ctx.tenantId, plantId: plantB.id, customerId: customer.id, paymentStatus: "PARTIAL", salesDate: now, subtotalAmount: 2000, taxableAmount: 2000, totalAmount: 2000, paidAmount: 1500, dueAmount: 500, createdBy: ctx.userId, idempotencyKey: `dash-sale-b-${suffix}` } })
  ]);

  await Promise.all([
    prisma.materialPurchase.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, vendorId: vendor.id, materialId: material.id, unitId: unit.id, quantity: 10, rate: 60, materialAmount: 600, totalAmount: 600, paymentStatus: "PARTIAL", paidAmount: 300, dueAmount: 300, purchaseDate: now, createdBy: ctx.userId, idempotencyKey: `dash-pur-a-${suffix}` } }),
    prisma.materialPurchase.create({ data: { tenantId: ctx.tenantId, plantId: plantB.id, vendorId: vendor.id, materialId: material.id, unitId: unit.id, quantity: 10, rate: 90, materialAmount: 900, totalAmount: 900, paymentStatus: "PARTIAL", paidAmount: 500, dueAmount: 400, purchaseDate: now, createdBy: ctx.userId, idempotencyKey: `dash-pur-b-${suffix}` } }),
    prisma.customerAccountSummary.create({ data: { tenantId: ctx.tenantId, customerId: customer.id, totalSales: 3000, totalReceived: 2100, currentOutstanding: 900, availableAdvance: 50, lastSaleDate: now } }),
    prisma.vendorAccountSummary.create({ data: { tenantId: ctx.tenantId, vendorId: vendor.id, totalPurchase: 1500, totalPaid: 800, currentOutstanding: 700, availableAdvance: 25, lastPurchaseDate: now } })
  ]);

  const payment = await prisma.customerPayment.create({ data: { tenantId: ctx.tenantId, customerId: customer.id, paymentMethod: "UPI", amount: 700, paymentDate: now, receivedByUserId: ctx.userId, appliedToOutstanding: 700, idempotencyKey: `dash-cp-${suffix}` } });
  await prisma.customerPaymentAllocation.createMany({ data: [{ tenantId: ctx.tenantId, paymentId: payment.id, saleId: saleA.id, amount: 300 }, { tenantId: ctx.tenantId, paymentId: payment.id, saleId: saleB.id, amount: 400 }] });
  await prisma.vendorPayment.createMany({ data: [{ tenantId: ctx.tenantId, vendorId: vendor.id, paymentMethod: "UPI", amount: 100, paidByUserId: ctx.userId, paymentDate: now, plantId: plantA.id, idempotencyKey: `dash-vp-a-${suffix}` }, { tenantId: ctx.tenantId, vendorId: vendor.id, paymentMethod: "UPI", amount: 200, paidByUserId: ctx.userId, paymentDate: now, plantId: plantB.id, idempotencyKey: `dash-vp-b-${suffix}` }] });

  const labour = await prisma.labour.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, name: `Labour ${suffix}`, openingBalance: 0, status: "ACTIVE", createdBy: ctx.userId } });
  await prisma.labourAccountSummary.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, labourId: labour.id, totalWorkAmount: 250, currentOutstanding: 250 } });
  await prisma.labourWorkEntry.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, labourId: labour.id, workDate: now, entryMode: "CUSTOM_WORK", workType: "CUSTOM", rate: 250, calculatedAmount: 250, finalAmount: 250, status: "ACTIVE", createdBy: ctx.userId, idempotencyKey: `dash-lab-${suffix}` } });

  const cashier = await prisma.cashier.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, userId: ctx.userId, openingBalance: 0, isActive: true, createdBy: ctx.userId } });
  await prisma.cashierLedger.create({ data: { tenantId: ctx.tenantId, plantId: plantA.id, cashierId: cashier.id, transactionType: "MANUAL_CREDIT", referenceType: "TEST", creditAmount: 50, debitAmount: 0, transactionDate: now, status: "ACTIVE", createdBy: ctx.userId, idempotencyKey: `dash-cash-${suffix}` } });

  return { ...ctx, plantA, plantB, dashboardDate };
}

test("integration: dashboard overview reconciles all-plant and plant-scoped financial semantics", async () => {
  const ctx = await seedDashboardData();
  const periodQuery = `period=CUSTOM&dateFrom=${ctx.dashboardDate}&dateTo=${ctx.dashboardDate}`;
  const all = await ctx.request.get(`/api/v1/dashboard/overview?${periodQuery}`).set("Authorization", `Bearer ${ctx.token}`);
  assert.equal(all.status, 200);
  assert.equal(all.body.data.metadata.timezone, "Asia/Kolkata");
  assert.equal(all.body.data.metadata.scope.type, "ALL_ALLOWED");
  assert.equal(all.body.data.operational.production.quantity, 300);
  assert.equal(all.body.data.operational.finishedStock.availableQuantity, 1200);
  assert.equal(all.body.data.financial.sales.amount, 3000);
  assert.equal(all.body.data.financial.purchases.amount, 1500);
  assert.equal(all.body.data.financial.expenses.amount, 300);
  assert.equal(all.body.data.financial.customerCollections.amount, 700);
  assert.equal(all.body.data.financial.customerCollections.attribution, "TENANT_PAYMENTS");
  assert.equal(all.body.data.financial.customerDue.amount, 900);
  assert.equal(all.body.data.financial.customerDue.availableAdvance, 50);
  assert.equal(all.body.data.financial.vendorPayable.amount, 700);
  assert.equal(all.body.data.financial.cashier.accountableBalance, 50);

  const plant = await ctx.request.get(`/api/v1/dashboard/overview?${periodQuery}&plantId=${ctx.plantA.id}`).set("Authorization", `Bearer ${ctx.token}`);
  assert.equal(plant.status, 200);
  assert.equal(plant.body.data.metadata.scope.type, "PLANT");
  assert.equal(plant.body.data.operational.production.quantity, 100);
  assert.equal(plant.body.data.financial.sales.amount, 1000);
  assert.equal(plant.body.data.financial.customerDue.amount, 400);
  assert.equal(plant.body.data.financial.customerDue.availableAdvance, null);
  assert.equal(plant.body.data.financial.customerCollections.amount, 300);
  assert.equal(plant.body.data.financial.customerCollections.attribution, "ALLOCATED_TO_SCOPED_SALES");
  assert.equal(plant.body.data.financial.vendorPayable.amount, 300);
  assert.equal(plant.body.data.financial.vendorPayments.amount, 100);
  assert.equal(plant.body.data.operational.rawMaterialStock.lowStockCount, 1);
});

test("integration: dashboard trends and plant comparison are database-aggregated and scoped", async () => {
  const ctx = await seedDashboardData();
  const periodQuery = `period=CUSTOM&dateFrom=${ctx.dashboardDate}&dateTo=${ctx.dashboardDate}`;
  const trends = await ctx.request.get(`/api/v1/dashboard/trends?${periodQuery}`).set("Authorization", `Bearer ${ctx.token}`);
  assert.equal(trends.status, 200);
  assert.equal(trends.body.data.rows.length, 1);
  assert.equal(trends.body.data.rows[0].productionQuantity, 300);
  assert.equal(trends.body.data.rows[0].salesAmount, 3000);
  assert.equal(trends.body.data.rows[0].purchaseAmount, 1500);
  assert.equal(trends.body.data.rows[0].expenseAmount, 300);

  const comparison = await ctx.request.get(`/api/v1/dashboard/plant-comparison?${periodQuery}`).set("Authorization", `Bearer ${ctx.token}`);
  assert.equal(comparison.status, 200);
  assert.equal(comparison.body.data.rows.length, 2);
  const rowA = comparison.body.data.rows.find((row: any) => row.plant.id === ctx.plantA.id);
  assert.ok(rowA);
  assert.equal(rowA.operational.productionQuantity, 100);
  assert.equal(rowA.financial.salesAmount, 1000);
  assert.equal(rowA.financial.vendorDue, 300);
});

test("integration: legacy dashboard summary contract remains available", async () => {
  const ctx = await seedDashboardData();
  const response = await ctx.request.get(`/api/v1/dashboard/summary?plantId=${ctx.plantA.id}`).set("Authorization", `Bearer ${ctx.token}`);
  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(response.body.data).sort(), ["customerOutstanding", "expenseSummary", "generatedAt", "lowStockAlerts", "openAlerts", "todayProduction", "todaySales", "vendorPayable"].sort());
});
