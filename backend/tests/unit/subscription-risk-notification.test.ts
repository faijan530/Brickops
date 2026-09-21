import assert from "node:assert/strict";
import test from "node:test";
import type { SubscriptionStatus } from "@prisma/client";
import {
  resolveSubscriptionRiskStatus,
  subscriptionRiskPriority
} from "../../src/modules/notifications/service/subscription-risk.policy";

function source(input: Partial<{
  status: SubscriptionStatus;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  graceEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
  providerStatus: string | null;
}> = {}) {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    tenantId: "22222222-2222-4222-8222-222222222222",
    status: input.status ?? "ACTIVE" as SubscriptionStatus,
    trialEndsAt: input.trialEndsAt ?? null,
    currentPeriodEnd: input.currentPeriodEnd ?? null,
    graceEndsAt: input.graceEndsAt ?? null,
    cancelAtPeriodEnd: input.cancelAtPeriodEnd ?? false,
    providerStatus: input.providerStatus ?? null
  };
}

test("subscription risk policy resolves payment and access risk from authoritative state", () => {
  const now = new Date("2026-09-18T17:30:00.000Z");

  assert.equal(resolveSubscriptionRiskStatus(source({ status: "PAST_DUE" }), now), "PAST_DUE");
  assert.equal(resolveSubscriptionRiskStatus(source({ status: "SUSPENDED" }), now), "SUSPENDED");
  assert.equal(resolveSubscriptionRiskStatus(source({ status: "ACTIVE", providerStatus: "pending" }), now), "PAYMENT_PENDING");
  assert.equal(resolveSubscriptionRiskStatus(source({ status: "ACTIVE", providerStatus: "halted" }), now), "PAYMENT_HALTED");
  assert.equal(resolveSubscriptionRiskStatus(source({ status: "ACTIVE" }), now), null);
});

test("subscription risk policy uses exact instant boundaries without local-time ambiguity", () => {
  const boundary = new Date("2026-09-18T18:30:00.000Z");

  assert.equal(resolveSubscriptionRiskStatus(source({
    status: "TRIAL",
    trialEndsAt: boundary
  }), new Date(boundary.getTime() - 1)), null);

  assert.equal(resolveSubscriptionRiskStatus(source({
    status: "TRIAL",
    trialEndsAt: boundary
  }), boundary), "EXPIRED");
});

test("subscription risk priority escalates access-ending states", () => {
  assert.equal(subscriptionRiskPriority("PAST_DUE"), "HIGH");
  assert.equal(subscriptionRiskPriority("GRACE"), "HIGH");
  assert.equal(subscriptionRiskPriority("SUSPENDED"), "URGENT");
  assert.equal(subscriptionRiskPriority("EXPIRED"), "URGENT");
  assert.equal(subscriptionRiskPriority("PAYMENT_HALTED"), "URGENT");
});
