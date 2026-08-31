import test from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

type ValuationRow = { averageUnitCost: Prisma.Decimal; inventoryValue: Prisma.Decimal; isTrusted: boolean; costMethod: string };
type MaterialSaleItemRow = { quantity: Prisma.Decimal; rate: Prisma.Decimal; costUnitRateSnapshot: Prisma.Decimal; costAmountSnapshot: Prisma.Decimal; costTrustedSnapshot: boolean };

async function setupMaterialBusiness() {
  const tenant = await registerTenant();
  const plant = await prisma.plant.create({ data: { tenantId: tenant.tenantId, name: `P2AE10 Plant ${Date.now()}`, address: "Test", state: "MP", district: "Singrauli", isDefault: true } });
  await prisma.userPlant.create({ data: { tenantId: tenant.tenantId, userId: tenant.userId, plantId: plant.id, isActive: true } });
  const unit = await prisma.unit.create({ data: { tenantId: tenant.tenantId, name: `Bag ${Date.now()}`, code: `B${Math.floor(Math.random() * 999999)}` } });
  const material = await prisma.materialType.create({ data: { tenantId: tenant.tenantId, name: `Cement ${Date.now()}`, unitId: unit.id } });
  const vendor = await prisma.vendor.create({ data: { tenantId: tenant.tenantId, name: `Vendor ${Date.now()}` } });
  const customer = await prisma.customer.create({ data: { tenantId: tenant.tenantId, name: `Customer ${Date.now()}` } });
  return { ...tenant, plant, unit, material, vendor, customer };
}

async function valuation(tenantId: string, plantId: string, materialId: string) {
  const rows = await prisma.$queryRaw<ValuationRow[]>(Prisma.sql`
    SELECT "averageUnitCost", "inventoryValue", "isTrusted", "costMethod"
    FROM "MaterialInventoryValuation"
    WHERE "tenantId" = ${tenantId}::uuid AND "plantId" = ${plantId}::uuid AND "materialId" = ${materialId}::uuid
  `);
  return rows[0];
}

test("P2A-E10: purchases build moving WAC; material sale snapshots COGS; cancellation restores original value", async () => {
  const ctx = await setupMaterialBusiness();

  const purchase = async (quantity: number, rate: number) => ctx.request.post("/api/v1/material-purchases").set(auth(ctx.token)).send({
    plantId: ctx.plant.id,
    vendorId: ctx.vendor.id,
    materialId: ctx.material.id,
    quantity,
    rate,
    transportCost: 0,
    paymentStatus: "DUE",
    paidAmount: 0,
    purchaseDate: new Date().toISOString(),
    idempotencyKey: randomUUID(),
    useAdvance: false
  });

  const first = await purchase(100, 350);
  assert.equal(first.status, 201, JSON.stringify(first.body));
  let value = await valuation(ctx.tenantId, ctx.plant.id, ctx.material.id);
  assert.ok(value);
  assert.equal(Number(value.averageUnitCost), 350);
  assert.equal(Number(value.inventoryValue), 35000);
  assert.equal(value.isTrusted, true);

  const second = await purchase(50, 400);
  assert.equal(second.status, 201, JSON.stringify(second.body));
  value = await valuation(ctx.tenantId, ctx.plant.id, ctx.material.id);
  assert.ok(Math.abs(Number(value.averageUnitCost) - 366.6667) < 0.0001, String(value.averageUnitCost));
  assert.ok(Math.abs(Number(value.inventoryValue) - 55000) < 0.01, String(value.inventoryValue));
  assert.equal(value.isTrusted, true);

  const config = await ctx.request.patch(`/api/v1/sales/materials/${ctx.material.id}/config`).set(auth(ctx.token)).send({
    isSellable: true,
    defaultSaleRate: 450,
    salesDescription: "Cement bag resale"
  });
  assert.equal(config.status, 200, JSON.stringify(config.body));

  // P2A-E11 replaces the old blanket material-GST block with explicit GST setup.
  // This legacy WAC fixture intentionally has no GST registration/profile, so GST must fail
  // before any inventory or ledger mutation with the new setup-required error.
  const gstNeedsSetup = await ctx.request.post("/api/v1/sales").set(auth(ctx.token)).send({
    plantId: ctx.plant.id,
    customerId: ctx.customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: randomUUID(),
    invoiceType: "GST",
    receivedAmount: 0,
    transportCharge: 0,
    useAdvance: false,
    items: [{ itemType: "MATERIAL", materialId: ctx.material.id, quantity: 1, rate: 450 }]
  });
  assert.equal(gstNeedsSetup.status, 409, JSON.stringify(gstNeedsSetup.body));
  assert.equal(gstNeedsSetup.body.error.code, "GST_REGISTRATION_REQUIRED");

  const sale = await ctx.request.post("/api/v1/sales").set(auth(ctx.token)).send({
    plantId: ctx.plant.id,
    customerId: ctx.customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: randomUUID(),
    invoiceType: "NON_GST",
    receivedAmount: 0,
    transportCharge: 0,
    useAdvance: false,
    items: [{ itemType: "MATERIAL", materialId: ctx.material.id, quantity: 30, rate: 450 }]
  });
  assert.equal(sale.status, 201, JSON.stringify(sale.body));
  const saleId = sale.body.data.id as string;

  const stockAfterSale = await prisma.materialStock.findUniqueOrThrow({ where: { tenantId_plantId_materialId: { tenantId: ctx.tenantId, plantId: ctx.plant.id, materialId: ctx.material.id } } });
  assert.equal(Number(stockAfterSale.currentQuantity), 120);
  const itemRows = await prisma.$queryRaw<MaterialSaleItemRow[]>(Prisma.sql`
    SELECT "quantity", "rate", "costUnitRateSnapshot", "costAmountSnapshot", "costTrustedSnapshot"
    FROM "SaleMaterialItem" WHERE "tenantId" = ${ctx.tenantId}::uuid AND "saleId" = ${saleId}::uuid
  `);
  assert.equal(itemRows.length, 1);
  assert.equal(Number(itemRows[0].quantity), 30);
  assert.equal(Number(itemRows[0].rate), 450);
  assert.ok(Math.abs(Number(itemRows[0].costUnitRateSnapshot) - 366.6667) < 0.0001);
  assert.ok(Math.abs(Number(itemRows[0].costAmountSnapshot) - 11000.001) < 0.02);
  assert.equal(itemRows[0].costTrustedSnapshot, true);

  const customerSummary = await prisma.customerAccountSummary.findUniqueOrThrow({ where: { customerId: ctx.customer.id } });
  assert.equal(Number(customerSummary.totalSales), 13500);
  assert.equal(Number(customerSummary.currentOutstanding), 13500);

  const cancel = await ctx.request.post(`/api/v1/sales/${saleId}/cancel`).set(auth(ctx.token)).send({ idempotencyKey: randomUUID() });
  assert.equal(cancel.status, 200, JSON.stringify(cancel.body));
  const stockAfterCancel = await prisma.materialStock.findUniqueOrThrow({ where: { tenantId_plantId_materialId: { tenantId: ctx.tenantId, plantId: ctx.plant.id, materialId: ctx.material.id } } });
  assert.equal(Number(stockAfterCancel.currentQuantity), 150);
  value = await valuation(ctx.tenantId, ctx.plant.id, ctx.material.id);
  assert.ok(Math.abs(Number(value.inventoryValue) - 55000) < 0.05, String(value.inventoryValue));
  assert.ok(Math.abs(Number(value.averageUnitCost) - 366.6667) < 0.0002, String(value.averageUnitCost));

  const summaryAfterCancel = await prisma.customerAccountSummary.findUniqueOrThrow({ where: { customerId: ctx.customer.id } });
  assert.equal(Number(summaryAfterCancel.totalSales), 0);
  assert.equal(Number(summaryAfterCancel.currentOutstanding), 0);
});

test("P2A-E10: direct material sale is blocked when legacy valuation is untrusted", async () => {
  const ctx = await setupMaterialBusiness();
  await prisma.materialStock.create({ data: { tenantId: ctx.tenantId, plantId: ctx.plant.id, materialId: ctx.material.id, unitId: ctx.unit.id, currentQuantity: 10, unitRate: 300 } });
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO "MaterialInventoryValuation" ("id", "tenantId", "plantId", "materialId", "averageUnitCost", "inventoryValue", "costMethod", "isTrusted", "updatedAt")
    VALUES (${randomUUID()}::uuid, ${ctx.tenantId}::uuid, ${ctx.plant.id}::uuid, ${ctx.material.id}::uuid, 300, 3000, 'LEGACY_REFERENCE_BASELINE', false, NOW())
  `);
  await ctx.request.patch(`/api/v1/sales/materials/${ctx.material.id}/config`).set(auth(ctx.token)).send({ isSellable: true, defaultSaleRate: 350 });

  const blocked = await ctx.request.post("/api/v1/sales").set(auth(ctx.token)).send({
    plantId: ctx.plant.id,
    customerId: ctx.customer.id,
    salesDate: new Date().toISOString(),
    idempotencyKey: randomUUID(),
    invoiceType: "NON_GST",
    receivedAmount: 0,
    transportCharge: 0,
    useAdvance: false,
    items: [{ itemType: "MATERIAL", materialId: ctx.material.id, quantity: 1, rate: 350 }]
  });
  assert.equal(blocked.status, 409, JSON.stringify(blocked.body));
  assert.equal(blocked.body.error.code, "MATERIAL_COST_BASELINE_REQUIRED");
});
