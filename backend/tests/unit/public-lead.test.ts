import test from "node:test";
import assert from "node:assert/strict";
import { publicLeadSchema } from "../../src/modules/public-lead/validator/public-lead.validator";
import { publicLeadSanitizers } from "../../src/modules/public-lead/service/public-lead.service";

test("P2A-03 unit: public lead validator accepts minimal valid enquiry", () => {
  const result = publicLeadSchema.safeParse({
    body: { name: "Plant Owner", mobile: "9876543210", consent: true },
    params: {},
    query: {}
  });
  assert.equal(result.success, true);
});

test("P2A-03 unit: public lead validator rejects missing name, invalid mobile and missing/false consent", () => {
  const missingName = publicLeadSchema.safeParse({ body: { mobile: "9876543210", consent: true }, params: {}, query: {} });
  assert.equal(missingName.success, false);
  const invalidMobile = publicLeadSchema.safeParse({ body: { name: "Owner", mobile: "1234567890", consent: true }, params: {}, query: {} });
  assert.equal(invalidMobile.success, false);
  const missingConsent = publicLeadSchema.safeParse({ body: { name: "Owner", mobile: "9876543210" }, params: {}, query: {} });
  assert.equal(missingConsent.success, false);
  const falseConsent = publicLeadSchema.safeParse({ body: { name: "Owner", mobile: "9876543210", consent: false }, params: {}, query: {} });
  assert.equal(falseConsent.success, false);
});

test("P2A-03 unit: public lead validator bounds plants and message size", () => {
  const tooManyPlants = publicLeadSchema.safeParse({ body: { name: "Owner", mobile: "9876543210", consent: true, numberOfPlants: 101 }, params: {}, query: {} });
  assert.equal(tooManyPlants.success, false);
  const oversized = publicLeadSchema.safeParse({ body: { name: "Owner", mobile: "9876543210", consent: true, message: "x".repeat(1001) }, params: {}, query: {} });
  assert.equal(oversized.success, false);
});

test("P2A-03 unit: source page is allowlisted and strips attacker-controlled query data", () => {
  assert.equal(publicLeadSanitizers.normalizeSourcePage("/features/production-management?token=secret#x"), "/features/production-management");
  assert.equal(publicLeadSanitizers.normalizeSourcePage("https://evil.example/phish"), "/book-demo");
  assert.equal(publicLeadSanitizers.normalizeSourcePage("/dashboard/customers"), "/book-demo");
});

test("P2A-03 unit: referrer stores only safe http origin and pathname", () => {
  assert.equal(publicLeadSanitizers.normalizeReferrer("https://example.com/campaign?mobile=9876543210&utm_source=test"), "https://example.com/campaign");
  assert.equal(publicLeadSanitizers.normalizeReferrer("javascript:alert(1)"), null);
  assert.equal(publicLeadSanitizers.normalizeReferrer("not a url"), null);
});
