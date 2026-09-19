import test from "node:test";
import assert from "node:assert/strict";
import { buildInvoicePdf } from "../../src/modules/invoice/service/invoice-pdf";

const base = {
  companyName: "Acme Bricks",
  sellerLegalName: "Acme Bricks Private Limited",
  sellerGstin: "27ABCDE1234F1Z5",
  sellerAddress: "MIDC Industrial Area, Pune, Maharashtra 411001",
  sellerState: "Maharashtra",
  sellerStateCode: "27",
  sellerPostalCode: "411001",
  sellerPhone: "9999999999",
  sellerEmail: "billing@example.com",
  invoiceNumber: "INV-2026-000001",
  customerName: "Test Customer",
  customerAddress: "Customer Road, Pune",
  customerMobile: "8888888888",
  buyerStateCode: "27",
  placeOfSupplyStateCode: "27",
  salesDate: "2026-09-15T10:00:00.000Z",
  itemsTotal: "1000.00",
  transportationCharge: "0.00",
  taxableAmount: "1000.00",
  gstAmount: "180.00",
  cgstAmount: "90.00",
  sgstAmount: "90.00",
  igstAmount: "0.00",
  grandTotal: "1180.00",
  amountInWords: "One Thousand One Hundred Eighty Rupees Only",
  paid: "500.00",
  due: "680.00",
  invoiceTerms: "Payment due within 15 days."
};

test("unit: non-GST invoice renders professional invoice structure without GST columns", () => {
  const pdf = buildInvoicePdf({
    ...base,
    documentType: "NON_GST_INVOICE",
    items: [{
      name: "Fly Ash Brick",
      hsnCode: null,
      quantity: "100",
      rate: "10.00",
      taxableValue: "1000.00",
      gstRate: "0.00",
      cgstAmount: "0.00",
      sgstAmount: "0.00",
      igstAmount: "0.00",
      amount: "1000.00"
    }]
  }).toString("utf8");

  assert.match(pdf, /Acme Bricks/);
  assert.match(pdf, /INVOICE/);
  assert.match(pdf, /BILL TO/);
  assert.match(pdf, /PAYMENT STATUS/);
  assert.match(pdf, /SUMMARY/);
  assert.match(pdf, /GRAND TOTAL/);
  assert.match(pdf, /Amount in Words/);
  assert.match(pdf, /One Thousand One Hundred Eighty Rupees Only/);
  assert.doesNotMatch(pdf, /GST%/);
  assert.doesNotMatch(pdf, /GST Total/);
  assert.doesNotMatch(pdf, /BrickOps/);
});

test("unit: bill of supply keeps HSN without GST amount columns", () => {
  const pdf = buildInvoicePdf({
    ...base,
    documentType: "BILL_OF_SUPPLY",
    gstAmount: "0.00",
    grandTotal: "1000.00",
    paid: "1000.00",
    due: "0.00",
    items: [{
      name: "Exempt Product",
      hsnCode: "6815",
      quantity: "100",
      rate: "10.00",
      taxableValue: "1000.00",
      gstRate: "0.00",
      cgstAmount: "0.00",
      sgstAmount: "0.00",
      igstAmount: "0.00",
      amount: "1000.00"
    }]
  }).toString("utf8");

  assert.match(pdf, /BILL OF SUPPLY/);
  assert.match(pdf, /HSN/);
  assert.match(pdf, /Exempt Product/);
  assert.doesNotMatch(pdf, /GST%/);
  assert.doesNotMatch(pdf, /GST Total/);
});

test("unit: cancelled invoice is visibly retained as void", () => {
  const pdf = buildInvoicePdf({
    ...base,
    documentType: "TAX_INVOICE",
    documentStatus: "CANCELLED",
    items: [{
      name: "Fly Ash Brick",
      hsnCode: "6815",
      quantity: "100",
      rate: "10.00",
      taxableValue: "1000.00",
      gstRate: "18.00",
      cgstAmount: "90.00",
      sgstAmount: "90.00",
      igstAmount: "0.00",
      amount: "1000.00"
    }]
  }).toString("utf8");

  assert.match(pdf, /CANCELLED \/ VOID/);
  assert.match(pdf, /Historical document only/);
  assert.match(pdf, /Paid at issue/);
  assert.match(pdf, /Outstanding at issue/);
  assert.match(pdf, /INV-2026-000001/);
});

test("unit: long tax invoice paginates without dropping final items and repeats headings", () => {
  const items = Array.from({ length: 70 }, (_, index) => ({
    name: `Fly Ash Brick Batch ${index + 1}`,
    hsnCode: "6815",
    quantity: "100",
    rate: "10.00",
    taxableValue: "1000.00",
    gstRate: "18.00",
    cgstAmount: "90.00",
    sgstAmount: "90.00",
    igstAmount: "0.00",
    amount: "1000.00"
  }));
  const pdf = buildInvoicePdf({ ...base, documentType: "TAX_INVOICE", items }).toString("utf8");

  assert.match(pdf, /\/Count [2-9][0-9]*/);
  assert.match(pdf, /Acme Bricks/);
  assert.match(pdf, /TAX INVOICE INV-2026-000001/);
  assert.match(pdf, /Fly Ash Brick Batch 1/);
  assert.match(pdf, /Fly Ash Brick Batch 70/);
  assert.match(pdf, /Taxable/);
  assert.match(pdf, /GST%/);
  assert.match(pdf, /CGST/);
  assert.match(pdf, /SGST/);
  assert.match(pdf, /IGST/);
  assert.match(pdf, /SUMMARY/);
});


test("unit: invoice PDF uses Unicode-safe Type1 fallback for unsupported scripts", () => {
  const pdf = buildInvoicePdf({
    ...base,
    customerName: "ग्राहक أحمد",
    documentType: "NON_GST_INVOICE",
    items: [{
      name: "ईंट طوب",
      hsnCode: null,
      quantity: "10",
      rate: "10.00",
      taxableValue: "100.00",
      gstRate: "0.00",
      cgstAmount: "0.00",
      sgstAmount: "0.00",
      igstAmount: "0.00",
      amount: "100.00"
    }]
  }).toString("latin1");

  assert.match(pdf, /\[U\+0917\]/);
  assert.match(pdf, /\[U\+0623\]/);
  assert.doesNotMatch(pdf, /ग्राहक|أحمد/);
});
