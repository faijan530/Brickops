import test from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

const validSellerGstin = "27ABCDE1234F1Z0";

async function setupGstContext() {
  const { request, token, tenantId, userId } = await registerTenant();
  const plant = await prisma.plant.create({
    data: {
      tenantId,
      name: `GST V2 Plant ${Date.now()}-${Math.random()}`,
      address: "Pune, Maharashtra",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({
    data: { tenantId, name: `GST V2 Brick ${Date.now()}-${Math.random()}`, sizeLabel: "4x8", status: "ACTIVE" }
  });
  const customer = await prisma.customer.create({
    data: { tenantId, name: `GST V2 Customer ${Date.now()}-${Math.random()}`, state: "Maharashtra", address: "Pune", status: "ACTIVE" }
  });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 100 } });

  const registration = await request
    .put("/api/v1/sales/gst/registration")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId: plant.id,
      gstRegistered: true,
      gstin: validSellerGstin,
      legalName: "BrickOps GST V2 Test Industries",
      address: "Pune, Maharashtra",
      stateCode: "27"
    });
  assert.equal(registration.status, 200);

  const profile = await request
    .put("/api/v1/sales/gst/item-profile")
    .set("Authorization", `Bearer ${token}`)
    .send({
      itemType: "FINISHED_GOOD",
      brickSizeId: brick.id,
      hsnCode: "6815",
      taxability: "TAXABLE",
      gstRate: 18,
      sourceNote: "GST V2 integration fixture"
    });
  assert.equal(profile.status, 200);

  return { request, token, tenantId, plant, brick, customer };
}

test("integration: GST V2 intra-state sale persists immutable tax snapshot and is idempotent", async () => {
  const { request, token, tenantId, plant, brick, customer } = await setupGstContext();
  const salesDate = new Date().toISOString();
  const idempotencyKey = `gst-v2-sale-${Date.now()}`;
  const body = {
    plantId: plant.id,
    customerId: customer.id,
    salesDate,
    idempotencyKey,
    invoiceType: "GST",
    pricingTaxMode: "EXCLUSIVE_OF_TAX",
    transportCharge: 100,
    items: [{ itemType: "FINISHED_GOOD", brickSizeId: brick.id, quantity: 10, rate: 100 }]
  };

  const preview = await request.post("/api/v1/sales/tax-preview").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate,
    invoiceType: "GST",
    pricingTaxMode: "EXCLUSIVE_OF_TAX",
    transportCharge: 100,
    items: body.items
  });
  assert.equal(preview.status, 200);
  assert.equal(Number(preview.body.data.taxableAmount), 1100);
  assert.equal(Number(preview.body.data.gstAmount), 198);
  assert.equal(Number(preview.body.data.cgstAmount), 99);
  assert.equal(Number(preview.body.data.sgstAmount), 99);
  assert.equal(Number(preview.body.data.igstAmount), 0);
  assert.equal(Number(preview.body.data.totalAmount), 1298);

  const created = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(body);
  assert.equal(created.status, 201);
  const saleId = created.body.data.id as string;

  const stockAfterFirstPost = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } }
  });
  assert.equal(Number(stockAfterFirstPost.availableQuantity), 90);

  const snapshots = await prisma.$queryRaw<Array<{
    documentType: string;
    taxableValue: Prisma.Decimal;
    cgstAmount: Prisma.Decimal;
    sgstAmount: Prisma.Decimal;
    igstAmount: Prisma.Decimal;
    totalTaxAmount: Prisma.Decimal;
  }>>(Prisma.sql`
    SELECT "documentType", "taxableValue", "cgstAmount", "sgstAmount", "igstAmount", "totalTaxAmount"
    FROM "SaleTaxSnapshot"
    WHERE "tenantId"=${tenantId}::uuid AND "saleId"=${saleId}::uuid
  `);
  assert.equal(snapshots.length, 1);
  assert.equal(snapshots[0]!.documentType, "TAX_INVOICE");
  assert.equal(Number(snapshots[0]!.taxableValue), 1100);
  assert.equal(Number(snapshots[0]!.totalTaxAmount), 198);

  const taxLines = await prisma.$queryRaw<Array<{ hsnCode: string; gstRate: Prisma.Decimal; cgstAmount: Prisma.Decimal; sgstAmount: Prisma.Decimal }>>(Prisma.sql`
    SELECT "hsnCode", "gstRate", "cgstAmount", "sgstAmount"
    FROM "SaleTaxLineSnapshot"
    WHERE "tenantId"=${tenantId}::uuid AND "saleId"=${saleId}::uuid
  `);
  assert.equal(taxLines.length, 1);
  assert.equal(taxLines[0]!.hsnCode, "6815");
  assert.equal(Number(taxLines[0]!.gstRate), 18);

  const replay = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(body);
  assert.equal(replay.status, 200);
  assert.equal(replay.body.data.id, saleId);

  const stockAfterReplay = await prisma.finishedGoodsStock.findUniqueOrThrow({
    where: { tenantId_plantId_brickSizeId: { tenantId, plantId: plant.id, brickSizeId: brick.id } }
  });
  assert.equal(Number(stockAfterReplay.availableQuantity), 90);

  const snapshotCount = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
    SELECT COUNT(*)::bigint AS "count" FROM "SaleTaxSnapshot" WHERE "tenantId"=${tenantId}::uuid AND "saleId"=${saleId}::uuid
  `);
  assert.equal(Number(snapshotCount[0]!.count), 1);

  const invoice = await request.get(`/api/v1/invoices/${saleId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(invoice.status, 200);
  assert.equal(invoice.body.data.taxSnapshot.documentType, "TAX_INVOICE");
  assert.equal(Number(invoice.body.data.taxSnapshot.cgstAmount), 99);
});

test("integration: GST V2 derives IGST for interstate buyer", async () => {
  const { request, token, plant, brick, customer } = await setupGstContext();
  await prisma.customer.update({ where: { id: customer.id }, data: { state: "Madhya Pradesh" } });

  const preview = await request.post("/api/v1/sales/tax-preview").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate: new Date().toISOString(),
    invoiceType: "GST",
    pricingTaxMode: "EXCLUSIVE_OF_TAX",
    items: [{ itemType: "FINISHED_GOOD", brickSizeId: brick.id, quantity: 10, rate: 100 }]
  });
  assert.equal(preview.status, 200);
  assert.equal(Number(preview.body.data.cgstAmount), 0);
  assert.equal(Number(preview.body.data.sgstAmount), 0);
  assert.equal(Number(preview.body.data.igstAmount), 180);
  assert.equal(Number(preview.body.data.totalAmount), 1180);
});

test("integration: GST V2 persists Bill of Supply for exempt/nil-rated supply", async () => {
  const { request, token, tenantId, plant, brick, customer } = await setupGstContext();

  const exemptProfile = await request
    .put("/api/v1/sales/gst/item-profile")
    .set("Authorization", `Bearer ${token}`)
    .send({
      itemType: "FINISHED_GOOD",
      brickSizeId: brick.id,
      hsnCode: "6815",
      taxability: "EXEMPT",
      gstRate: 0,
      sourceNote: "Bill of Supply integration fixture"
    });
  assert.equal(exemptProfile.status, 200);

  const salesDate = new Date().toISOString();
  const preview = await request.post("/api/v1/sales/tax-preview").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate,
    invoiceType: "GST",
    items: [{ itemType: "FINISHED_GOOD", brickSizeId: brick.id, quantity: 5, rate: 100 }]
  });
  assert.equal(preview.status, 200);
  assert.equal(preview.body.data.documentType, "BILL_OF_SUPPLY");
  assert.equal(Number(preview.body.data.gstAmount), 0);
  assert.equal(Number(preview.body.data.totalAmount), 500);

  const created = await request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    customerId: customer.id,
    salesDate,
    idempotencyKey: `gst-v2-bos-${Date.now()}`,
    invoiceType: "GST",
    items: [{ itemType: "FINISHED_GOOD", brickSizeId: brick.id, quantity: 5, rate: 100 }]
  });
  assert.equal(created.status, 201);

  const snapshot = await prisma.$queryRaw<Array<{ documentType: string; totalTaxAmount: Prisma.Decimal }>>(Prisma.sql`
    SELECT "documentType", "totalTaxAmount" FROM "SaleTaxSnapshot"
    WHERE "tenantId"=${tenantId}::uuid AND "saleId"=${created.body.data.id}::uuid
  `);
  assert.equal(snapshot[0]!.documentType, "BILL_OF_SUPPLY");
  assert.equal(Number(snapshot[0]!.totalTaxAmount), 0);
});
