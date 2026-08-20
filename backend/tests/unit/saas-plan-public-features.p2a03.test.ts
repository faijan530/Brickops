import test from "node:test";
import assert from "node:assert/strict";
import { setSaasPlanPublicFeaturesSchema } from "../../src/modules/saas-plan/validator/saas-plan.validator";

test("P2A-03 public feature validation accepts ordered labels and rejects oversized lists", () => {
  const planId = "00000000-0000-4000-8000-000000000001";
  const valid = setSaasPlanPublicFeaturesSchema.safeParse({
    body: { features: ["Production", "Stock", "Customer ledger"], reason: "Update public plan" },
    params: { planId },
    query: {}
  });
  assert.equal(valid.success, true);

  const invalid = setSaasPlanPublicFeaturesSchema.safeParse({
    body: { features: Array.from({ length: 13 }, (_, index) => `Feature ${index + 1}`), reason: "Too many features" },
    params: { planId },
    query: {}
  });
  assert.equal(invalid.success, false);
});
