import test from "node:test";
import assert from "node:assert/strict";
import { resolveEffectiveSubscriptionStatus } from "../../src/core/subscription/subscription-access.service";

const now = new Date("2026-08-17T04:30:00.000Z");
const base = {
  trialEndsAt: null,
  currentPeriodEnd: null,
  graceEndsAt: null,
  cancelAtPeriodEnd: false
};

test("unit: trial expires exactly at its configured end timestamp", () => {
  assert.equal(resolveEffectiveSubscriptionStatus({ ...base, status: "TRIAL", trialEndsAt: new Date(now.getTime() - 1) }, now), "EXPIRED");
  assert.equal(resolveEffectiveSubscriptionStatus({ ...base, status: "TRIAL", trialEndsAt: new Date(now) }, now), "EXPIRED");
  assert.equal(resolveEffectiveSubscriptionStatus({ ...base, status: "TRIAL", trialEndsAt: new Date(now.getTime() + 1) }, now), "TRIAL");
});

test("unit: expired paid period enters grace before becoming expired", () => {
  const periodEnd = new Date(now.getTime() - 60_000);
  assert.equal(resolveEffectiveSubscriptionStatus({ ...base, status: "ACTIVE", currentPeriodEnd: periodEnd, graceEndsAt: new Date(now.getTime() + 60_000) }, now), "GRACE");
  assert.equal(resolveEffectiveSubscriptionStatus({ ...base, status: "ACTIVE", currentPeriodEnd: periodEnd, graceEndsAt: new Date(now.getTime() - 1) }, now), "EXPIRED");
});

test("unit: period-end cancellation becomes effective exactly at paid period end", () => {
  assert.equal(resolveEffectiveSubscriptionStatus({ ...base, status: "ACTIVE", cancelAtPeriodEnd: true, currentPeriodEnd: new Date(now.getTime() + 1) }, now), "ACTIVE");
  assert.equal(resolveEffectiveSubscriptionStatus({ ...base, status: "ACTIVE", cancelAtPeriodEnd: true, currentPeriodEnd: new Date(now) }, now), "CANCELLED");
  assert.equal(resolveEffectiveSubscriptionStatus({ ...base, status: "ACTIVE", cancelAtPeriodEnd: true, currentPeriodEnd: new Date(now.getTime() - 1) }, now), "CANCELLED");
});

test("unit: explicit suspended state remains authoritative regardless of dates", () => {
  assert.equal(resolveEffectiveSubscriptionStatus({ ...base, status: "SUSPENDED", trialEndsAt: new Date(now.getTime() + 86_400_000) }, now), "SUSPENDED");
});
