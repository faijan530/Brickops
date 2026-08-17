import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { config } from "../../src/core/config";
import { buildBillingDocumentPdf } from "../../src/modules/billing/service/billing-document-pdf";
import { RazorpayPaymentProvider } from "../../src/modules/billing/provider/razorpay-payment.provider";
import { billingAccountUpdateSchema, checkoutCreateSchema } from "../../src/modules/billing/validator/billing.validator";

test("P2A-03 billing unit: checkout validator accepts versioned paid-plan request", () => {
  const result = checkoutCreateSchema.safeParse({
    body: { planCode: "PLANT", billingCycle: "YEARLY", idempotencyKey: "checkout-unit-123456" },
    params: {},
    query: {}
  });
  assert.equal(result.success, true);
});

test("P2A-03 billing unit: checkout validator rejects unsafe cycle, short idempotency and extra amount", () => {
  assert.equal(checkoutCreateSchema.safeParse({ body: { planCode: "PLANT", billingCycle: "WEEKLY", idempotencyKey: "checkout-unit-123456" }, params: {}, query: {} }).success, false);
  assert.equal(checkoutCreateSchema.safeParse({ body: { planCode: "PLANT", billingCycle: "MONTHLY", idempotencyKey: "short" }, params: {}, query: {} }).success, false);
  assert.equal(checkoutCreateSchema.safeParse({ body: { planCode: "PLANT", billingCycle: "MONTHLY", idempotencyKey: "checkout-unit-123456", amount: 1 }, params: {}, query: {} }).success, false);
});

test("P2A-03 billing unit: billing identity validates Indian invoice fields", () => {
  const valid = billingAccountUpdateSchema.safeParse({
    body: {
      billingName: "MJ Bricks",
      billingEmail: "owner@example.com",
      billingMobile: "9876543210",
      gstin: "23ABCDE1234F1Z5",
      addressLine1: "Industrial Area",
      city: "Singrauli",
      state: "Madhya Pradesh",
      stateCode: "23",
      postalCode: "486886"
    },
    params: {},
    query: {}
  });
  assert.equal(valid.success, true);

  const invalid = billingAccountUpdateSchema.safeParse({
    body: { billingName: "M", billingMobile: "1234567890", stateCode: "2", postalCode: "123" },
    params: {},
    query: {}
  });
  assert.equal(invalid.success, false);
});

test("P2A-03 billing unit: Razorpay webhook signature uses exact raw body", () => {
  const previousMode = config.RAZORPAY_MODE;
  const previousSecret = config.RAZORPAY_WEBHOOK_SECRET_TEST;
  (config as any).RAZORPAY_MODE = "test";
  (config as any).RAZORPAY_WEBHOOK_SECRET_TEST = "unit-webhook-secret-123";
  try {
    const provider = new RazorpayPaymentProvider();
    const raw = Buffer.from(JSON.stringify({ event: "subscription.charged", payload: { subscription: { entity: { id: "sub_unit_123" } } } }));
    const signature = createHmac("sha256", "unit-webhook-secret-123").update(raw).digest("hex");
    assert.equal(provider.verifyWebhook(raw, signature), true);
    assert.equal(provider.verifyWebhook(Buffer.from(`${raw.toString("utf8")} `), signature), false);
    assert.equal(provider.verifyWebhook(raw, "not-a-valid-hex-signature"), false);
  } finally {
    (config as any).RAZORPAY_MODE = previousMode;
    (config as any).RAZORPAY_WEBHOOK_SECRET_TEST = previousSecret;
  }
});

test("P2A-03 billing unit: Razorpay subscription webhook parser extracts provider references", () => {
  const provider = new RazorpayPaymentProvider();
  const raw = Buffer.from(JSON.stringify({
    event: "subscription.charged",
    payload: {
      subscription: { entity: { id: "sub_unit_123" } },
      payment: { entity: { id: "pay_unit_123", subscription_id: "sub_unit_123" } },
      invoice: { entity: { id: "inv_unit_123" } }
    }
  }));
  const parsed = provider.parseWebhook(raw);
  assert.equal(parsed.eventType, "subscription.charged");
  assert.equal(parsed.providerSubscriptionId, "sub_unit_123");
  assert.equal(parsed.providerPaymentId, "pay_unit_123");
  assert.equal(parsed.providerInvoiceId, "inv_unit_123");
});

test("P2A-03 billing unit: subscription billing PDF emits a valid PDF envelope", () => {
  const pdf = buildBillingDocumentPdf({
    title: "Subscription Invoice",
    reference: "Invoice BOPS-INV/2026-27/000001",
    lines: [
      { label: "Billing name", value: "MJ Bricks" },
      { label: "Total", value: "INR 2499.00" }
    ]
  });
  const text = pdf.toString("latin1");
  assert.equal(text.startsWith("%PDF-1.4"), true);
  assert.equal(text.includes("Subscription Invoice"), true);
  assert.equal(text.endsWith("%%EOF"), true);
});
