import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";

const request = supertest(app);
const mobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

type LeadRow = {
  id: string;
  name: string;
  mobile: string;
  businessName: string | null;
  sourcePage: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  referrer: string | null;
  consent: boolean;
};

async function readLead(id: string) {
  const rows = await prisma.$queryRaw<LeadRow[]>`SELECT "id", "name", "mobile", "businessName", "sourcePage", "utmSource", "utmMedium", "utmCampaign", "referrer", "consent" FROM "marketing"."PublicLead" WHERE "id" = ${id}::uuid`;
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

test("P2A-03 public lead: source/referrer are sanitized and UTMs are bounded request data", async () => {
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
      utmSource: "search",
      utmMedium: "cpc",
      utmCampaign: "brick-factory",
      consent: true
    });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  const row = await readLead(response.body.data.enquiryId);
  assert.equal(row.sourcePage, "/features/production-management");
  assert.equal(row.referrer, "https://search.example/results");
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

  const missingConsent = await request.post("/api/v1/public/leads").send({ name: "Owner", mobile: mobile() });
  assertValidationFailure(missingConsent);

  const falseConsent = await request.post("/api/v1/public/leads").send({ name: "Owner", mobile: mobile(), consent: false });
  assertValidationFailure(falseConsent);
});

test("P2A-03 public catalogue exposes only active public plan fields and no platform-admin access", async () => {
  const code = `P2A03_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const publicPlan = await prisma.saasPlan.create({
    data: { code, name: "P2A03 Public Test", billingCycle: "MONTHLY", price: 1234, currency: "INR", trialDays: 7, maxPlants: 2, maxUsers: 8, features: { advancedReports: true, exports: false }, status: "ACTIVE", isPublic: true, sortOrder: 999 }
  });
  const internal = await prisma.saasPlan.create({
    data: { code: `${code}_INTERNAL`, name: "Internal Test", billingCycle: "MONTHLY", price: 9999, currency: "INR", trialDays: 0, features: {}, status: "ACTIVE", isPublic: false, sortOrder: 1000 }
  });

  try {
    const response = await request.get("/api/v1/subscription/plans/public");
    assert.equal(response.status, 200, JSON.stringify(response.body));
    const row = response.body.data.find((plan: { id: string }) => plan.id === publicPlan.id);
    assert.ok(row);
    assert.equal(response.body.data.some((plan: { id: string }) => plan.id === internal.id), false);
    assert.deepEqual(Object.keys(row).sort(), ["billingCycle", "code", "currency", "features", "id", "maxPlants", "maxUsers", "name", "price", "sortOrder", "trialDays"].sort());

    const admin = await request.get("/api/v1/platform-admin/dashboard");
    assert.equal(admin.status, 401);
  } finally {
    await prisma.saasPlan.deleteMany({ where: { id: { in: [publicPlan.id, internal.id] } } });
  }
});