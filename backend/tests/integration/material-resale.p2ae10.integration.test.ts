import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant, createVendor } from "../helpers/vendor-test.utils";

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function setup() {
  const tenant = await registerTenant();
  const vendorRes = await createVendor(tenant.token, { name: `E10 Vendor ${Date.now()}` });
  assert.equal(vendorRes.status, 201);
  const vendorId = vendorRes.body.data.id as string;

  const plant = await prisma.plant.create({
    data: {
      tenantId: tenant.tenantId,
      name: `E10 Plant ${Date.now()}`,
      address: "E10 Test Road",
      state: "Madhya Pradesh",
      district: "Singrauli",
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({ data: { tenantId: tenant.tenantId, userId: tenant.userId, plantId: plant.id, isActive: true } });

  const unit = await prisma.unit.create({
    data: { tenantId: tenant.tenantId, name: `Bag ${Date.now()}`, code: `E10${Math.floor(Math.random() * 99999)}`, status: "ACTIVE" }
  });
  const material = await prisma.materialType.create({
    data: { tenantId: tenant.tenantId, name: `Cement ${Date.now()}`, unitId: unit.id, status: "ACTIVE" }
  });
  const customer = await prisma.customer.create({
    data: { tenantId: tenant.tenantId, name: `E10 Customer ${Date.now()}`, status: "ACTIVE" }
  });

  return { ...tenant, vendorId, plant, unit, material, customer };
}

async function purchase(input: ReturnType<typeof setup> extends Promise<infer T> ? T : never, quantity: number, rate: number) {
  const res = await input.request
    .post("/api/v1/material-purchases")
    .set(auth(input.token))
    .send({
      plantId: input.plant.id,
      vendorId: input.vendorId,
      materialId: input.material.id,
      quantity,
      rate,
      transportCost: 0,
      paymentStatus: "DUE",
      paidAmount: 0,
      purchaseDate: new Date().toISOString(),
      idempotencyKey: randomUUID()
    });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data;
}

test("P2A-E10: purchases build moving WAC and material sale snapshots COGS without changing remaining average", async () => {
  const ctx = await setup();
  await purchase(ctx, 100, 350);
  await purchase(ctx, 50, 400);

  const optionsBefore = await ctx.request
    .get(`/api/v1/sales/materials/options?plantId=${ctx.plant.id}&includeNonSellable=true`)
    .set(auth(ctx.token));
  assert.equal(optionsBefore.status, 200, JSON.stringify(optionsBefore.body));
  const before = optionsBefore.body.data.find((row: any) => row.materialId === ctx.material.id);
  assert.ok(before);
  assert.equal(Number(before.currentQuantity), 150);
  assert.equal(before.costStatus, "TRUSTED");
  assert.ok(Math.abs(Number(before.averageUnitCost) - 366.6667) < 0.0002);

  const config = await ctx.request
    .patch(`/api/v1/sales/materials/${ctx.material.id}/config`)
    .set(auth(ctx.token))
    .send({ isSellable: true, defaultSaleRate: 430, salesDescription: "Cement resale" });
  assert.equal(config.status, 200, JSON.stringify(config.body));

  const sale = await ctx.request
    .post("/api/v1/sales")
    .set(auth(ctx.token))
    .send({
      plantId: ctx.plant.id,
      customerId: ctx.customer.id,
      salesDate: new Date().toISOString(),
      invoiceType: "NON_GST",
      receivedAmount: 0,
      transportCharge: 0,
      useAdvance: false,
      idempotencyKey: randomUUID(),
      items: [{ itemType: "MATERIAL", materialId: ctx.material.id, quantity: 30, rate: 430 }]
    });
  assert.equal(sale.status, 201, JSON.stringify(sale.body));
  assert.equal(sale.body.data.items.length, 1);
  assert.equal(sale.body.data.items[0].itemType, "MATERIAL");
  assert.equal(Number(sale.body.data.items[0].quantity), 30);
  assert.ok(Math.abs(Number(sale.body.data.items[0].costUnitRateSnapshot) - 366.6667) < 0.0002);
  assert.ok(Math.abs(Number(sale.body.data.items[0].costAmountSnapshot) - 11000.001) < 0.01);

  const stock = await prisma.materialStock.findUniqueOrThrow({
    where: { tenantId_plantId_materialId: { tenantId: ctx.tenantId, plantId: ctx.plant.id, materialId: ctx.material.id } }
  });
  assert.equal(Number(stock.currentQuantity), 120);

  const valuationRows = await prisma.$queryRaw<Array<{ averageUnitCost: any; inventoryValue: any; isTrusted: boolean }>>`
    SELECT "averageUnitCost", "inventoryValue", "isTrusted"
    FROM "MaterialInventoryValuation"
    WHERE "tenantId" = ${ctx.tenantId}::uuid AND "plantId" = ${ctx.plant.id}::uuid AND "materialId" = ${ctx.material.id}::uuid
  `;
  assert.equal(valuationRows[0]?.isTrusted, true);
  assert.ok(Math.abs(Number(valuationRows[0]?.averageUnitCost) - 366.6667) < 0.0002);
  assert.ok(Math.abs(Number(valuationRows[0]?.inventoryValue) - 44000.004) < 0.02);

  const invoice = await prisma.invoiceSnapshot.findFirstOrThrow({ where: { tenantId: ctx.tenantId, saleId: sale.body.data.id }, include: { items: true } });
  assert.equal(invoice.items.length, 1);
  assert.equal(invoice.items[0].brickSizeId, null);
  assert.match(invoice.items[0].itemName, /Cement/);
  assert.equal(Number(invoice.items[0].quantity), 30);
});

test("P2A-E10: material-sale cancellation restores original historical inventory value and quantity", async () => {
  const ctx = await setup();
  await purchase(ctx, 10, 100);

  const config = await ctx.request
    .patch(`/api/v1/sales/materials/${ctx.material.id}/config`)
    .set(auth(ctx.token))
    .send({ isSellable: true, defaultSaleRate: 150 });
  assert.equal(config.status, 200, JSON.stringify(config.body));

  const sale = await ctx.request.post("/api/v1/sales").set(auth(ctx.token)).send({
    plantId: ctx.plant.id,
    customerId: ctx.customer.id,
    salesDate: new Date().toISOString(),
    invoiceType: "NON_GST",
    receivedAmount: 0,
    transportCharge: 0,
    useAdvance: false,
    idempotencyKey: randomUUID(),
    items: [{ itemType: "MATERIAL", materialId: ctx.material.id, quantity: 4, rate: 150 }]
  });
  assert.equal(sale.status, 201, JSON.stringify(sale.body));

  // Add newer stock at a different cost after the sale. Cancellation must restore the sold
  // quantity at its original sale-time cost, not at today's WAC.
  await purchase(ctx, 6, 200);

  const cancel = await ctx.request
    .post(`/api/v1/sales/${sale.body.data.id}/cancel`)
    .set(auth(ctx.token))
    .send({ idempotencyKey: randomUUID() });
  assert.equal(cancel.status, 200, JSON.stringify(cancel.body));
  assert.equal(cancel.body.data.salesStatus, "CANCELLED");

  const stock = await prisma.materialStock.findUniqueOrThrow({
    where: { tenantId_plantId_materialId: { tenantId: ctx.tenantId, plantId: ctx.plant.id, materialId: ctx.material.id } }
  });
  assert.equal(Number(stock.currentQuantity), 16);

  const valuation = await prisma.$queryRaw<Array<{ averageUnitCost: any; inventoryValue: any }>>`
    SELECT "averageUnitCost", "inventoryValue"
    FROM "MaterialInventoryValuation"
    WHERE "tenantId" = ${ctx.tenantId}::uuid AND "plantId" = ${ctx.plant.id}::uuid AND "materialId" = ${ctx.material.id}::uuid
  `;
  // 6 remaining from first purchase @100 + 6 new @200 + 4 restored @100 = 2200 / 16 = 137.5
  assert.ok(Math.abs(Number(valuation[0]?.inventoryValue) - 2200) < 0.02);
  assert.ok(Math.abs(Number(valuation[0]?.averageUnitCost) - 137.5) < 0.0002);

  const reversalRows = await prisma.$queryRaw<Array<{ count: bigint }>>`
    SELECT COUNT(*)::bigint AS count FROM "MaterialStockLedger"
    WHERE "tenantId" = ${ctx.tenantId}::uuid AND "referenceId" = ${sale.body.data.id}::uuid AND "ledgerType"::text = 'MATERIAL_SALE_REVERSAL_IN'
  `;
  assert.equal(Number(reversalRows[0]?.count ?? 0n), 1);
});

test("P2A-E10: material resale fails closed when sale configuration or GST setup is missing", async () => {
  const ctx = await setup();
  await purchase(ctx, 5, 100);

  const notSellable = await ctx.request.post("/api/v1/sales").set(auth(ctx.token)).send({
    plantId: ctx.plant.id,
    customerId: ctx.customer.id,
    salesDate: new Date().toISOString(),
    invoiceType: "NON_GST",
    receivedAmount: 0,
    transportCharge: 0,
    idempotencyKey: randomUUID(),
    items: [{ itemType: "MATERIAL", materialId: ctx.material.id, quantity: 1, rate: 120 }]
  });
  assert.equal(notSellable.status, 400, JSON.stringify(notSellable.body));
  assert.equal(notSellable.body.error.code, "MATERIAL_NOT_SELLABLE");

  await ctx.request.patch(`/api/v1/sales/materials/${ctx.material.id}/config`).set(auth(ctx.token)).send({ isSellable: true, defaultSaleRate: 120 });
  const gstNeedsSetup = await ctx.request.post("/api/v1/sales").set(auth(ctx.token)).send({
    plantId: ctx.plant.id,
    customerId: ctx.customer.id,
    salesDate: new Date().toISOString(),
    invoiceType: "GST",
    receivedAmount: 0,
    transportCharge: 0,
    idempotencyKey: randomUUID(),
    items: [{ itemType: "MATERIAL", materialId: ctx.material.id, quantity: 1, rate: 120 }]
  });
  assert.equal(gstNeedsSetup.status, 409, JSON.stringify(gstNeedsSetup.body));
  assert.equal(gstNeedsSetup.body.error.code, "GST_REGISTRATION_REQUIRED");
});
