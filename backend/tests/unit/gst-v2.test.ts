import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateGstinCheckCharacter,
  classifyGstDocumentType,
  gstinStateCode,
  isGstinStateConsistent,
  isValidGstin,
  stateCodeFromName
} from "../../src/shared/utils/gst";
import {
  gstCreateSaleSchema,
  gstItemProfileSchema,
  gstRegistrationSchema
} from "../../src/modules/sales/validator/gst-sales.validator";

const plantId = "11111111-1111-1111-1111-111111111111";
const customerId = "22222222-2222-2222-2222-222222222222";
const brickSizeId = "33333333-3333-3333-3333-333333333333";
const materialId = "44444444-4444-4444-4444-444444444444";
const validGstin = "27ABCDE1234F1Z0";

test("unit: GSTIN checksum helper validates deterministic GSTIN", () => {
  assert.equal(calculateGstinCheckCharacter("27ABCDE1234F1Z"), "0");
  assert.equal(isValidGstin(validGstin), true);
  assert.equal(isValidGstin("27ABCDE1234F1Z9"), false);
  assert.equal(gstinStateCode(validGstin), "27");
});

test("unit: GST state normalization supports names and state codes", () => {
  assert.equal(stateCodeFromName("Maharashtra"), "27");
  assert.equal(stateCodeFromName("27"), "27");
  assert.equal(isGstinStateConsistent(validGstin, "Maharashtra"), true);
  assert.equal(isGstinStateConsistent(validGstin, "Madhya Pradesh"), false);
});

test("unit: GST document classifier selects tax invoice, bill of supply and non-GST invoice", () => {
  assert.equal(classifyGstDocumentType("GST", ["TAXABLE"]), "TAX_INVOICE");
  assert.equal(classifyGstDocumentType("GST", ["EXEMPT", "NIL_RATED"]), "BILL_OF_SUPPLY");
  assert.equal(classifyGstDocumentType("NON_GST", ["NON_GST"]), "NON_GST_INVOICE");
  assert.throws(() => classifyGstDocumentType("GST", ["NON_GST"]), /GST_NON_GST_ITEM_REQUIRES_NON_GST_INVOICE/);
});

test("unit: GST registration validator enforces checksum and state code", () => {
  const good = gstRegistrationSchema.safeParse({
    body: {
      plantId,
      gstRegistered: true,
      gstin: validGstin,
      legalName: "BrickOps Demo Industries",
      stateCode: "27",
      defaultBrickHsnCode: "6815",
      defaultBrickGstRate: 18
    },
    params: {},
    query: {}
  });
  assert.equal(good.success, true);

  const wrongState = gstRegistrationSchema.safeParse({
    body: {
      plantId,
      gstRegistered: true,
      gstin: validGstin,
      legalName: "BrickOps Demo Industries",
      stateCode: "23"
    },
    params: {},
    query: {}
  });
  assert.equal(wrongState.success, false);

  const badChecksum = gstRegistrationSchema.safeParse({
    body: {
      plantId,
      gstRegistered: true,
      gstin: "27ABCDE1234F1Z9",
      legalName: "BrickOps Demo Industries",
      stateCode: "27"
    },
    params: {},
    query: {}
  });
  assert.equal(badChecksum.success, false);
});

test("unit: GST item profile validator enforces taxability/rate rules", () => {
  assert.equal(gstItemProfileSchema.safeParse({
    body: { itemType: "FINISHED_GOOD", brickSizeId, hsnCode: "6815", taxability: "TAXABLE", gstRate: 18 },
    params: {},
    query: {}
  }).success, true);

  assert.equal(gstItemProfileSchema.safeParse({
    body: { itemType: "MATERIAL", materialId, hsnCode: "2523", taxability: "EXEMPT", gstRate: 0 },
    params: {},
    query: {}
  }).success, true);

  assert.equal(gstItemProfileSchema.safeParse({
    body: { itemType: "MATERIAL", materialId, hsnCode: "2523", taxability: "EXEMPT", gstRate: 18 },
    params: {},
    query: {}
  }).success, false);
});

test("unit: GST sale validator rejects mixed finished-good/material transaction", () => {
  const parsed = gstCreateSaleSchema.safeParse({
    body: {
      plantId,
      customerId,
      salesDate: "2026-08-31T10:00:00.000Z",
      idempotencyKey: "gst-v2-unit-sale-01",
      invoiceType: "GST",
      pricingTaxMode: "EXCLUSIVE_OF_TAX",
      items: [
        { itemType: "FINISHED_GOOD", brickSizeId, quantity: 100, rate: 5 },
        { itemType: "MATERIAL", materialId, quantity: 2.5, rate: 100 }
      ]
    },
    params: {},
    query: {}
  });
  assert.equal(parsed.success, false);
});

test("unit: explicit invoice type selects GST V2 while omitted invoice type stays omitted for legacy compatibility", () => {
  const legacy = gstCreateSaleSchema.parse({
    body: {
      plantId,
      customerId,
      salesDate: "2026-08-31T10:00:00.000Z",
      idempotencyKey: "gst-v2-legacy-01",
      items: [{ brickSizeId, quantity: 10, rate: 5 }]
    },
    params: {},
    query: {}
  });
  assert.equal(legacy.body.invoiceType, undefined);

  const v2 = gstCreateSaleSchema.parse({
    body: {
      plantId,
      customerId,
      salesDate: "2026-08-31T10:00:00.000Z",
      idempotencyKey: "gst-v2-explicit-01",
      invoiceType: "NON_GST",
      items: [{ brickSizeId, quantity: 10, rate: 5 }]
    },
    params: {},
    query: {}
  });
  assert.equal(v2.body.invoiceType, "NON_GST");
});
