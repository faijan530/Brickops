import test from "node:test";
import assert from "node:assert/strict";
import { StubPaymentProvider } from "../../src/modules/billing/provider/stub-payment.provider";
import { paymentRecoveryConfirmSchema, paymentRecoveryStartSchema } from "../../src/modules/billing/validator/billing.validator";

test("P2A-03 recovery unit: start requires bounded idempotency key", () => {
  assert.equal(paymentRecoveryStartSchema.safeParse({ body: { idempotencyKey: "recovery-unit-123456" }, params: {}, query: {} }).success, true);
  assert.equal(paymentRecoveryStartSchema.safeParse({ body: { idempotencyKey: "short" }, params: {}, query: {} }).success, false);
});

test("P2A-03 recovery unit: confirm accepts provider proof only and rejects injected amount", () => {
  const proof = { providerSubscriptionId: "sub_stub_recovery_123", providerPaymentId: "pay_stub_recovery_123", providerSignature: "stub-valid-signature" };
  assert.equal(paymentRecoveryConfirmSchema.safeParse({ body: proof, params: {}, query: {} }).success, true);
  assert.equal(paymentRecoveryConfirmSchema.safeParse({ body: { ...proof, amount: 1 }, params: {}, query: {} }).success, false);
});

test("P2A-03 recovery unit: stub exposes deterministic latest successful recovery payment", async () => {
  const provider = new StubPaymentProvider();
  const created = await provider.createSubscription({
    checkoutId: "11111111-1111-4111-8111-111111111111",
    tenantId: "22222222-2222-4222-8222-222222222222",
    billingName: "Recovery Bricks",
    billingMobile: "9876543210",
    price: { priceVersionId: "33333333-3333-4333-8333-333333333333", planCode: "PLANT", planName: "Plant", billingCycle: "MONTHLY", amountMinor: 250000, currency: "INR" }
  });
  const recovery = await provider.preparePaymentRecoveryCheckout(created.providerSubscriptionId);
  assert.equal(recovery.mode, "CHECKOUT");
  assert.equal(recovery.subscriptionCardChange, true);
  const firstPayment = "pay_stub_first_recovery_unit";
  const latestPayment = "pay_stub_latest_recovery_unit";
  assert.equal(await provider.verifyCheckout({ providerSubscriptionId: created.providerSubscriptionId, providerPaymentId: firstPayment, providerSignature: "stub-valid-signature" }), true);
  assert.equal(await provider.verifyCheckout({ providerSubscriptionId: created.providerSubscriptionId, providerPaymentId: latestPayment, providerSignature: "stub-valid-signature" }), true);
  assert.equal((await provider.fetchLatestSubscriptionPayment(created.providerSubscriptionId))?.paymentId, latestPayment);
});
