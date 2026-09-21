import test from "node:test";
import assert from "node:assert/strict";
import { buildCustomerPaymentReceiptPdf } from "../../src/modules/customer-payment/service/customer-payment-receipt-pdf";
import { reminderPreviewSchema, shareStartedSchema } from "../../src/modules/customer-communication/validator/customer-communication.validator";
import { getCustomerPaymentReceiptSchema } from "../../src/modules/customer-payment/validator/customer-payment-receipt.validator";

const uuid = "11111111-1111-4111-8111-111111111111";

test("unit: p2c-02 communication validators accept supported native share actions", () => {
  const reminder = reminderPreviewSchema.safeParse({ body: { customerId: uuid }, params: {}, query: {} });
  assert.equal(reminder.success, true);

  for (const type of ["INVOICE", "STATEMENT", "PAYMENT_RECEIPT", "OUTSTANDING_REMINDER", "ORDER", "CHALLAN"] as const) {
    const result = shareStartedSchema.safeParse({ body: { type, entityId: uuid }, params: {}, query: {} });
    assert.equal(result.success, true, `${type} should be accepted`);
  }
});

test("unit: p2c-02 communication validators reject arbitrary share types and invalid ids", () => {
  assert.equal(
    shareStartedSchema.safeParse({ body: { type: "ARBITRARY_WHATSAPP_TEXT", entityId: uuid }, params: {}, query: {} }).success,
    false
  );
  assert.equal(
    reminderPreviewSchema.safeParse({ body: { customerId: "not-an-id" }, params: {}, query: {} }).success,
    false
  );
  assert.equal(
    getCustomerPaymentReceiptSchema.safeParse({ body: {}, params: { paymentId: "not-an-id" }, query: {} }).success,
    false
  );
});

test("unit: p2c-02 reversed payment receipt never presents reversed money as newly received", () => {
  const pdf = buildCustomerPaymentReceiptPdf({
    businessName: "BrickOps Demo",
    receiptNumber: "PAY-20260902-ABCDEF12",
    customerName: "Customer One",
    customerMobile: "9876543210",
    amount: "1250.00",
    paymentMethod: "UPI",
    paymentDate: "2026-09-02T08:00:00.000Z",
    currentOutstanding: "2500.00",
    availableAdvance: "0.00",
    status: "REVERSED",
    receivedBy: "Owner",
    notes: null
  }).toString("utf8");

  assert.match(pdf, /Status: REVERSED/);
  assert.match(pdf, /Payment amount .*reversed.*: 1250\.00/);
  assert.doesNotMatch(pdf, /Payment received: 1250\.00/);
  assert.match(pdf, /current authoritative[\s\S]*payment status/);
  assert.match(pdf, /Current outstanding: 2500\.00/);
  assert.doesNotMatch(pdf, /Remaining outstanding:/);
});

test("unit: p2c-02 active receipt labels account balance as current, not historical post-payment balance", () => {
  const pdf = buildCustomerPaymentReceiptPdf({
    businessName: "Plant Business",
    receiptNumber: "PAY-20260918-12345678",
    customerName: "Customer One",
    customerMobile: "9876543210",
    amount: "1000.00",
    paymentMethod: "CASH",
    paymentDate: "2026-09-18T08:00:00.000Z",
    currentOutstanding: "1750.00",
    availableAdvance: "0.00",
    status: "ACTIVE",
    receivedBy: "Owner",
    notes: null
  }).toString("utf8");

  assert.match(pdf, /Payment received: 1000\.00/);
  assert.match(pdf, /Current outstanding: 1750\.00/);
  assert.doesNotMatch(pdf, /Remaining outstanding:/);
});


test("unit: p2c-02 payment receipt sanitizes control characters and safely wraps long notes", () => {
  const malicious = "Customer)\n0 0 m (" + "x".repeat(180);
  const pdf = buildCustomerPaymentReceiptPdf({
    businessName: "Plant Business",
    receiptNumber: "PAY-20260918-87654321",
    customerName: malicious,
    customerMobile: "9876543210",
    amount: "500.00",
    paymentMethod: "UPI",
    paymentDate: "2026-09-18T08:00:00.000Z",
    currentOutstanding: "1000.00",
    availableAdvance: "0.00",
    status: "ACTIVE",
    receivedBy: "Owner",
    notes: malicious
  }).toString("utf8");

  assert.doesNotMatch(pdf, /Customer\\\)\n0 0 m/);
  assert.match(pdf, /Customer\\\) 0 0 m/);
  assert.match(pdf, /Current outstanding: 1000\.00/);
});


test("unit: p2c-02 payment receipt uses Unicode-safe Type1 fallback for unsupported scripts", () => {
  const pdf = buildCustomerPaymentReceiptPdf({
    businessName: "व्यवसाय شركة",
    receiptNumber: "PAY-20260919-ABCDEF12",
    customerName: "ग्राहक أحمد",
    customerMobile: "9876543210",
    amount: "500.00",
    paymentMethod: "UPI",
    paymentDate: "2026-09-19T08:00:00.000Z",
    currentOutstanding: "1000.00",
    availableAdvance: "0.00",
    status: "ACTIVE",
    receivedBy: "Owner",
    notes: "भुगतान دفع"
  }).toString("latin1");

  assert.match(pdf, /\[U\+0935\]/);
  assert.match(pdf, /\[U\+0623\]/);
  assert.doesNotMatch(pdf, /ग्राहक|أحمد|व्यवसाय|شركة/);
});
