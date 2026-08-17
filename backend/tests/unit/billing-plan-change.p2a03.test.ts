import test from "node:test";
import assert from "node:assert/strict";
import { planChangeConfirmSchema, planChangePreviewSchema } from "../../src/modules/billing/validator/billing.validator";
import { StubPaymentProvider } from "../../src/modules/billing/provider/stub-payment.provider";

test("P2A-03 plan change unit: preview accepts only public-style plan code and supported cycles", () => {
  const valid = planChangePreviewSchema.safeParse({
    body: { planCode: "MULTI_PLANT", billingCycle: "YEARLY" },
    params: {},
    query: {}
  });
  assert.equal(valid.success, true);

  const invalidCycle = planChangePreviewSchema.safeParse({
    body: { planCode: "PRO", billingCycle: "WEEKLY" },
    params: {},
    query: {}
  });
  assert.equal(invalidCycle.success, false);

  const injectedAmount = planChangePreviewSchema.safeParse({
    body: { planCode: "PRO", billingCycle: "MONTHLY", amount: 1 },
    params: {},
    query: {}
  });
  assert.equal(injectedAmount.success, false, "browser must never submit an authoritative plan-change amount");
});

test("P2A-03 plan change unit: confirmation requires a bounded idempotency key", () => {
  assert.equal(planChangeConfirmSchema.safeParse({
    body: { planCode: "PLANT", billingCycle: "MONTHLY", idempotencyKey: "change-123456789" },
    params: {},
    query: {}
  }).success, true);

  assert.equal(planChangeConfirmSchema.safeParse({
    body: { planCode: "PLANT", billingCycle: "MONTHLY", idempotencyKey: "short" },
    params: {},
    query: {}
  }).success, false);
});

test("P2A-03 plan change unit: payment-method capability prevents unsafe in-place UPI/eMandate updates", () => {
  const provider = new StubPaymentProvider();
  assert.equal(provider.subscriptionUpdateCapability("card"), "IN_PLACE");
  assert.equal(provider.subscriptionUpdateCapability(null), "IN_PLACE");
  assert.equal(provider.subscriptionUpdateCapability("upi"), "REPLACEMENT_AUTH_REQUIRED");
  assert.equal(provider.subscriptionUpdateCapability("UPI_AUTOPAY"), "REPLACEMENT_AUTH_REQUIRED");
  assert.equal(provider.subscriptionUpdateCapability("emandate"), "REPLACEMENT_AUTH_REQUIRED");
});

test("P2A-03 plan change unit: stub provider preserves cycle-end update semantics", async () => {
  const provider = new StubPaymentProvider();
  const scheduled = await provider.updateSubscriptionPlan("sub_stub_change_123", "plan_stub_target_123", "cycle_end");
  assert.equal(scheduled.providerSubscriptionId, "sub_stub_change_123");
  assert.equal(scheduled.providerPlanId, "plan_stub_target_123");
  assert.equal(scheduled.hasScheduledChanges, true);
  assert.ok(scheduled.changeScheduledAt instanceof Date);

  const immediate = await provider.updateSubscriptionPlan("sub_stub_change_123", "plan_stub_target_456", "now");
  assert.equal(immediate.hasScheduledChanges, false);
  assert.equal(immediate.changeScheduledAt, null);
});
