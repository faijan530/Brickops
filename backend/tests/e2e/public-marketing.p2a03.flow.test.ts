import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";

test("P2A-03 E2E: visitor can discover public plans and submit a demo request without tenant authentication", async () => {
  const request = supertest(app);
  const plans = await request.get("/api/v1/subscription/plans/public");
  assert.equal(plans.status, 200, JSON.stringify(plans.body));
  assert.ok(Array.isArray(plans.body.data));

  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const lead = await request
    .post("/api/v1/public/leads")
    .set("x-brickops-source-page", "/book-demo")
    .set("referer", "https://brickops.example/features/production-management?utm_source=search")
    .send({
      name: "E2E Factory Owner",
      mobile,
      businessName: "E2E Brick Plant",
      cityDistrict: "Singrauli",
      state: "Madhya Pradesh",
      numberOfPlants: 1,
      message: "Show production, inventory and payments",
      utmSource: "search",
      consent: true
    });
  assert.equal(lead.status, 201, JSON.stringify(lead.body));
  assert.equal(lead.body.data.status, "NEW");

  const rows = await prisma.$queryRaw<Array<{ id: string; sourcePage: string; referrer: string | null }>>`SELECT "id", "sourcePage", "referrer" FROM "marketing"."PublicLead" WHERE "id" = ${lead.body.data.enquiryId}::uuid`;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].sourcePage, "/book-demo");
  assert.equal(rows[0].referrer, "https://brickops.example/features/production-management");

  const protectedTenantEndpoint = await request.get("/api/v1/dashboard/overview");
  assert.equal(protectedTenantEndpoint.status, 401);
});
