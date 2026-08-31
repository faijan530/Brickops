import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import supertest from "supertest";
import { Prisma } from "@prisma/client";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";
import { disableFreeAcquisitionForTest } from "../helpers/free-plan-test.utils";

const request = supertest(app);
const mobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

type LeadRow = {
  id: string;
  name: string;
  mobile: string;
  businessName: string | null;
  sourcePage: string;
  intent: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  referrer: string | null;
  consent: boolean;
};

async function readLead(id: string) {
  const rows = await prisma.$queryRaw<LeadRow[]>`SELECT "id", "name", "mobile", "businessName", "sourcePage", "intent", "utmSource", "utmMedium", "utmCampaign", "referrer", "consent" FROM "marketing"."PublicLead" WHERE "id" = ${id}::uuid`;
  return rows[0];
}

test("P2A-03 public lead: minimal unauthenticated demo enquiry persists outside tenant data", async () => {
  const response = await request.post("/api/v1/public/leads").set("x-brickops-source-page", "/book-demo").send({ name: "Factory Owner", mobile: mobile(), consent: true });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.status, "NEW");
  assert.ok(response.body.data.enquiryId);

  const row = await readLead(response.body.data.enquiryId);
  assert.ok(row);
  assert.equal(row.name, "Factory Owner");
  assert.equal(row.sourcePage, "/book-demo");
  assert.equal(row.consent, true);

  const tenantLeak = await prisma.tenant.findFirst({ where: { id: response.body.data.enquiryId } });
  assert.equal(tenantLeak, null, "public enquiry must not create or impersonate a tenant");
});

test("P2A-03 public lead: source/referrer are sanitized and attribution plus intent are bounded request data", async () => {
  const leadMobile = mobile();
  const response = await request
    .post("/api/v1/public/leads")
    .set("x-brickops-source-page", "/features/production-management?secret=value#hero")
    .set("referer", "https://search.example/results?q=brickops&mobile=9876543210")
    .send({
      name: "Demo Owner",
      mobile: leadMobile,
      businessName: "<script>Factory</script>",
      cityDistrict: "Singrauli",
      state: "Madhya Pradesh",
      numberOfPlants: 2,
      message: "Need production and stock demo",
      intent: "enterprise",
      utmSource: "search",
      utmMedium: "cpc",
      utmCampaign: "brick-factory",
      consent: true
    });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  const row = await readLead(response.body.data.enquiryId);
  assert.equal(row.sourcePage, "/features/production-management");
  assert.equal(row.referrer, "https://search.example/results");
  assert.equal(row.intent, "enterprise");
  assert.equal(row.utmSource, "search");
  assert.equal(row.utmMedium, "cpc");
  assert.equal(row.utmCampaign, "brick-factory");
  assert.equal(row.businessName?.includes("<"), false);
  assert.equal(row.businessName?.includes(">"), false);
});

test("P2A-03 public lead: repeated legitimate enquiry is recorded separately and malformed payloads fail closed", async () => {
  const leadMobile = mobile();
  const payload = { name: "Repeat Owner", mobile: leadMobile, consent: true };
  const [first, second] = await Promise.all([
    request.post("/api/v1/public/leads").set("x-brickops-source-page", "/contact").send(payload),
    request.post("/api/v1/public/leads").set("x-brickops-source-page", "/contact").send(payload)
  ]);
  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.equal(second.status, 201, JSON.stringify(second.body));
  assert.notEqual(first.body.data.enquiryId, second.body.data.enquiryId);

  const assertValidationFailure = (response: supertest.Response) => {
    assert.equal(response.status, 422, JSON.stringify(response.body));
    assert.equal(response.body.success, false);
    assert.equal(response.body.errorCode, "VALIDATION_ERROR");
    assert.equal(response.body.error?.statusCode, 422);
  };

  const missingName = await request.post("/api/v1/public/leads").send({ mobile: mobile(), consent: true });
  assertValidationFailure(missingName);

  const invalidMobile = await request.post("/api/v1/public/leads").send({ name: "Owner", mobile: "1234567890", consent: true });
  assertValidationFailure(invalidMobile);

  const oversized = await request.post("/api/v1/public/leads").send({ name: "Owner", mobile: mobile(), message: "x".repeat(1001), consent: true });
  assertValidationFailure(oversized);

  const oversizedIntent = await request.post("/api/v1/public/leads").send({ name: "Owner", mobile: mobile(), intent: "x".repeat(81), consent: true });
  assertValidationFailure(oversizedIntent);

  const missingConsent = await request.post("/api/v1/public/leads").send({ name: "Owner", mobile: mobile() });
  assertValidationFailure(missingConsent);

  const falseConsent = await request.post("/api/v1/public/leads").send({ name: "Owner", mobile: mobile(), consent: false });
  assertValidationFailure(falseConsent);
});

test("P2A-03 public catalogue exposes active paid plans, configured trial days, versioned prices and public features", async () => {
  const freeState = await disableFreeAcquisitionForTest();
  const code = `P2A03_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const publicPlan = await prisma.saasPlan.create({
    data: { code, name: "P2A03 Public Test", billingCycle: "MONTHLY", price: 1234, currency: "INR", trialDays: 14, maxPlants: 2, maxUsers: 8, features: { advancedReports: true, exports: false }, status: "ACTIVE", isPublic: true, sortOrder: 999 }
  });
  const internal = await prisma.saasPlan.create({
    data: { code: `${code}_INTERNAL`, name: "Internal Test", billingCycle: "MONTHLY", price: 9999, currency: "INR", trialDays: 0, features: {}, status: "ACTIVE", isPublic: false, sortOrder: 1000 }
  });
  const priceVersionId = randomUUID();
  const featureOneId = randomUUID();
  const featureTwoId = randomUUID();

  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."SaasPriceVersion" (
      "id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault", "validFrom", "createdAt"
    ) VALUES (
      ${priceVersionId}::uuid, ${publicPlan.id}::uuid, 1, 'MONTHLY'::public."SaasBillingCycle", 1234, 'INR', 'EXCLUSIVE', true,
      CURRENT_TIMESTAMP - INTERVAL '1 minute', CURRENT_TIMESTAMP
    )
  `);
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."SaasPlanPublicFeature" ("id", "planId", "label", "sortOrder", "createdAt", "updatedAt") VALUES
      (${featureOneId}::uuid, ${publicPlan.id}::uuid, 'Admin feature one', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
      (${featureTwoId}::uuid, ${publicPlan.id}::uuid, 'Admin feature two', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `);

  try {
    const response = await request.get("/api/v1/subscription/plans/public");
    assert.equal(response.status, 200, JSON.stringify(response.body));
    const row = response.body.data.find((plan: { id: string }) => plan.id === publicPlan.id);
    assert.ok(row);
    assert.equal(response.body.data.some((plan: { id: string }) => plan.id === internal.id), false);
    assert.equal(response.body.data.some((plan: { code: string }) => plan.code === "FREE"), false);
    assert.deepEqual(
      Object.keys(row).sort(),
      ["annualSavingPercent", "code", "ctaMode", "features", "id", "isRecommended", "maxPlants", "maxUsers", "name", "prices", "quotas", "sortOrder", "trialDays"].sort()
    );
    assert.deepEqual(row.features, ["Admin feature one", "Admin feature two", "2 Plants", "8 Users"]);
    assert.deepEqual(
      row.quotas.map((quota: { code: string; limit: number | null }) => ({ code: quota.code, limit: quota.limit })),
      [
        { code: "ACTIVE_PLANTS", limit: 2 },
        { code: "ACTIVE_USERS", limit: 8 }
      ]
    );
    assert.equal(row.features.includes("advancedReports"), false);
    assert.equal(row.trialDays, 14);
    assert.equal(row.annualSavingPercent, 0);
    assert.equal(row.ctaMode, "START_TRIAL");
    assert.equal(row.prices.length, 1);
    assert.deepEqual(
      Object.keys(row.prices[0]).sort(),
      ["amount", "billingCycle", "currency", "priceVersionId", "taxBehavior", "version"].sort()
    );
    assert.equal(row.prices[0].priceVersionId, priceVersionId);
    assert.equal(row.prices[0].amount, 1234);
    assert.equal(row.prices[0].billingCycle, "MONTHLY");

    const admin = await request.get("/api/v1/platform-admin/dashboard");
    assert.equal(admin.status, 401);
  } finally {
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPlanPublicFeature" WHERE "planId" = ${publicPlan.id}::uuid`);
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPriceVersion" WHERE "id" = ${priceVersionId}::uuid`);
    await prisma.saasPlan.deleteMany({ where: { id: { in: [publicPlan.id, internal.id] } } });
    await freeState.restore();
  }
});
