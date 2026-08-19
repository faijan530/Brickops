import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { Prisma } from "@prisma/client";
import { prisma } from "../../src/core/prisma/client";

const request = supertest(app);
const password = "Password@123";
const mobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

test("P2A-03 registration: a new tenant receives active FREE with no trial or provider requirement", async () => {
  const ownerMobile = mobile();
  const ownerEmail = `p2a03-${Date.now()}-${ownerMobile}@example.com`;
  let tenantId: string | null = null;
  try {
    const registration = await request.post("/api/v1/auth/register").send({
      businessName: "P2A03 FREE Tenant",
      ownerName: "Owner",
      mobile: ownerMobile,
      email: ownerEmail,
      password
    });
    assert.equal(registration.status, 201, JSON.stringify(registration.body));

    const registrationUser = registration.body?.data?.user;
    assert.ok(registrationUser, "Registration response must include the authenticated user");
    assert.equal(registrationUser.fullName, "Owner");
    assert.equal(registrationUser.mobile, ownerMobile);
    assert.equal(registrationUser.email, ownerEmail);
    assert.equal(typeof registrationUser.tenantId, "string");
    assert.equal(registrationUser.role?.name, "Owner");

    const tenantReview = await request
      .get("/api/v1/tenants/me")
      .set("Authorization", `Bearer ${registration.body?.data?.accessToken ?? ""}`);
    assert.equal(tenantReview.status, 200, JSON.stringify(tenantReview.body));
    assert.equal(tenantReview.body?.data?.owner?.fullName, "Owner");
    assert.equal(tenantReview.body?.data?.owner?.mobile, ownerMobile);
    assert.equal(tenantReview.body?.data?.owner?.email, ownerEmail);

    const user = await prisma.user.findUniqueOrThrow({ where: { mobile: ownerMobile } });
    tenantId = user.tenantId;
    assert.equal(registrationUser.tenantId, tenantId);

    const subscription = await prisma.tenantSubscription.findUniqueOrThrow({
      where: { tenantId },
      include: { plan: true }
    });

    assert.equal(subscription.plan.code, "FREE");
    assert.equal(Number(subscription.plan.price), 0);
    assert.equal(subscription.status, "ACTIVE");
    assert.equal(subscription.trialStartedAt, null);
    assert.equal(subscription.trialEndsAt, null);
    assert.ok(subscription.currentPeriodStart);
    assert.equal(subscription.currentPeriodEnd, null);

    const providerRows = await prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*)::bigint AS "count"
      FROM billing."ProviderSubscription"
      WHERE "tenantId" = ${tenantId}::uuid
    `;
    assert.equal(Number(providerRows[0]?.count ?? 0), 0, "FREE registration must not create a provider subscription");

    const event = await prisma.subscriptionEvent.findFirst({
      where: { tenantId, subscriptionId: subscription.id, eventType: "FREE_SUBSCRIPTION_STARTED" }
    });
    assert.ok(event);
    assert.equal((event?.metadata as Record<string, unknown> | null)?.paymentMethodRequired, false);
  } finally {
    if (tenantId) {
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."ProviderSubscription" WHERE "tenantId" = ${tenantId}::uuid`);
    }
  }
});
