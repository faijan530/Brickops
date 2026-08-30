import test from "node:test";
import assert from "node:assert/strict";
import {
  FEATURE_DEFINITIONS,
  QUOTA_DEFINITIONS,
  canonicalFeatureList,
  featureEnabled,
  isFeatureCode,
  isLiveFeatureCode,
  isQuotaCode,
  resolveFeatureCode
} from "../../src/core/subscription/plan-registry";
import { isCanonicalPeriodQuotaPublicClaim } from "../../src/modules/saas-plan/service/saas-plan-public-feature.service";
import {
  replacePlanEntitlementsSchema,
  replacePlanQuotasSchema,
  updatePlanUsageRuntimeSchema
} from "../../src/modules/saas-plan/validator/plan-definition.validator";

const planId = "00000000-0000-4000-8000-000000000011";

test("P2C-11 registry is fail-closed for unknown and planned feature codes", () => {
  assert.equal(isFeatureCode("SALES_BILLING"), true);
  assert.equal(isLiveFeatureCode("SALES_BILLING"), true);
  assert.equal(isFeatureCode("NOT_A_FEATURE"), false);
  assert.equal(isLiveFeatureCode("NOT_A_FEATURE"), false);
  assert.equal(FEATURE_DEFINITIONS.NOTIFICATIONS.status, "PLANNED");
  assert.equal(isLiveFeatureCode("NOTIFICATIONS"), false);

  const canonical = canonicalFeatureList({ SALES_BILLING: true, NOTIFICATIONS: true, NOT_A_FEATURE: true });
  assert.deepEqual(canonical.map((row) => row.code), ["SALES_BILLING"]);
});

test("P2C-11 reads historical feature aliases without weakening canonical writes", () => {
  assert.equal(resolveFeatureCode("advancedReports"), "REPORTS_ADVANCED");
  assert.equal(resolveFeatureCode("offlinePwa"), "OFFLINE_ANDROID");
  assert.equal(resolveFeatureCode("NOT_A_FEATURE"), null);
  assert.equal(featureEnabled({ advancedReports: true }, "advancedReports"), true);
  assert.equal(featureEnabled({ advancedReports: true }, "REPORTS_ADVANCED"), true);
  assert.equal(featureEnabled({ exports: true }, "EXPORTS"), true);
  assert.equal(featureEnabled({ notifications: true }, "NOTIFICATIONS"), false, "planned legacy aliases remain fail-closed");
  assert.deepEqual(canonicalFeatureList({ advancedReports: true, exports: true }).map((row) => row.code), ["REPORTS_ADVANCED", "EXPORTS"]);

  const legacyWrite = replacePlanEntitlementsSchema.safeParse({
    body: { features: { advancedReports: true }, reason: "Legacy aliases are read-only compatibility" },
    params: { planId },
    query: {}
  });
  assert.equal(legacyWrite.success, false, "Plan Policy writes remain canonical-only");
});

test("P2C-11 quota registry keeps gauge and periodic quota semantics canonical", () => {
  assert.equal(isQuotaCode("ACTIVE_PLANTS"), true);
  assert.equal(isQuotaCode("SALES_ENTRIES"), true);
  assert.equal(isQuotaCode("UNKNOWN_QUOTA"), false);
  assert.equal(QUOTA_DEFINITIONS.ACTIVE_PLANTS.measurementType, "GAUGE");
  assert.equal(QUOTA_DEFINITIONS.ACTIVE_PLANTS.resetPolicy, "NONE");
  assert.equal(QUOTA_DEFINITIONS.SALES_ENTRIES.measurementType, "PERIOD_COUNT");
  assert.equal(QUOTA_DEFINITIONS.SALES_ENTRIES.resetPolicy, "CALENDAR_MONTH");
  assert.equal(QUOTA_DEFINITIONS.SALES_ENTRIES.requiredFeature, "SALES_BILLING");
  assert.equal(QUOTA_DEFINITIONS.PRODUCTION_ENTRIES.requiredFeature, "PRODUCTION");
});

test("P2C-11 legacy public feature editor cannot redefine canonical period quotas", () => {
  assert.equal(isCanonicalPeriodQuotaPublicClaim("100 Sales Entries/month"), true);
  assert.equal(isCanonicalPeriodQuotaPublicClaim(" 250 production entries / month "), true);
  assert.equal(isCanonicalPeriodQuotaPublicClaim("Unlimited Sales Entries"), true);
  assert.equal(isCanonicalPeriodQuotaPublicClaim("Unlimited Production Entries/month"), true);
  assert.equal(isCanonicalPeriodQuotaPublicClaim("Sales & Billing"), false);
  assert.equal(isCanonicalPeriodQuotaPublicClaim("Advanced Reports"), false);
});

test("P2C-11 plan policy writes require an explicit audit reason", () => {
  const entitlementWithoutReason = replacePlanEntitlementsSchema.safeParse({
    body: { features: { SALES_BILLING: true }, confirmActiveSubscribers: false },
    params: { planId },
    query: {}
  });
  assert.equal(entitlementWithoutReason.success, false);

  const quotaWithoutReason = replacePlanQuotasSchema.safeParse({
    body: { quotas: [{ quotaCode: "SALES_ENTRIES", limitValue: 100, enforcementEnabled: true, publicVisible: true }] },
    params: { planId },
    query: {}
  });
  assert.equal(quotaWithoutReason.success, false);

  const valid = replacePlanQuotasSchema.safeParse({
    body: {
      quotas: [{ quotaCode: "SALES_ENTRIES", limitValue: 100, enforcementEnabled: true, publicVisible: true }],
      reason: "Align sales quota with published plan",
      confirmActiveSubscribers: true
    },
    params: { planId },
    query: {}
  });
  assert.equal(valid.success, true);
});

test("P2C-11 runtime mutation requires both a changed flag and audit reason", () => {
  assert.equal(updatePlanUsageRuntimeSchema.safeParse({ body: { reason: "No actual change" }, params: {}, query: {} }).success, false);
  assert.equal(updatePlanUsageRuntimeSchema.safeParse({ body: { meteringEnabled: false }, params: {}, query: {} }).success, false);
  assert.equal(updatePlanUsageRuntimeSchema.safeParse({ body: { periodQuotaEnforcementEnabled: true, reason: "Certified reconciliation and race tests" }, params: {}, query: {} }).success, true);
});
