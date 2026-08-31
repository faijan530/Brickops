import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";
import { disableFreeAcquisitionForTest } from "../helpers/free-plan-test.utils";
import { ensureTestTrialPlan, TEST_TRIAL_BILLING_CYCLE, TEST_TRIAL_PLAN_CODE } from "../helpers/vendor-test.utils";

const request = supertest(app);
const password = "Password@123";
const mobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

async function register(planCode = TEST_TRIAL_PLAN_CODE) {
  const ownerMobile = mobile();
  const ownerEmail = `paid-trial-${Date.now()}-${ownerMobile}@example.com`;
  const response = await request.post("/api/v1/auth/register").send({
    businessName: "Paid Trial Tenant",
    ownerName: "Owner",
    mobile: ownerMobile,
    email: ownerEmail,
    password,
    planCode,
    billingCycle: TEST_TRIAL_BILLING_CYCLE
  });
  return { response, ownerMobile, ownerEmail };
}

async function createIsolatedTrialPlan(trialDays: number) {
  const code = `PAID_TRIAL_${trialDays}_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  const plan = await prisma.saasPlan.create({
    data: {
      code,
      name: `Paid Trial ${trialDays} Days`,
      billingCycle: TEST_TRIAL_BILLING_CYCLE,
      price: 999,
      currency: "INR",
      trialDays,
      maxPlants: 20,
      maxUsers: 100,
      features: { advancedReports: true, exports: true, offlinePwa: true },
      status: "ACTIVE",
      isPublic: true,
      sortOrder: 99010
    }
  });
  const priceVersionId = randomUUID();
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."SaasPriceVersion" (
      "id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault", "validFrom", "createdAt"
    ) VALUES (
      ${priceVersionId}::uuid, ${plan.id}::uuid, 1, ${TEST_TRIAL_BILLING_CYCLE}::public."SaasBillingCycle",
      999, 'INR', 'EXCLUSIVE', true, CURRENT_TIMESTAMP - INTERVAL '1 minute', CURRENT_TIMESTAMP
    )
  `);
  return { plan, priceVersionId };
}

async function cleanupIsolatedTrialPlan(planId: string, priceVersionId: string, tenantId?: string | null) {
  await ensureTestTrialPlan();
  const fallback = await prisma.saasPlan.findUniqueOrThrow({ where: { code: TEST_TRIAL_PLAN_CODE } });
  if (tenantId) {
    await prisma.tenantSubscription.updateMany({ where: { tenantId, planId }, data: { planId: fallback.id } });
  }
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPriceVersion" WHERE "id"=${priceVersionId}::uuid`);
  await prisma.saasPlan.deleteMany({ where: { id: planId } });
}

test("paid-plan registration: plan selection is mandatory and FREE cannot be requested", async () => {
  await ensureTestTrialPlan();
  const freeState = await disableFreeAcquisitionForTest();
  try {
    const withoutPlan = await request.post("/api/v1/auth/register").send({
      businessName: "Missing Plan Tenant",
      ownerName: "Owner",
      mobile: mobile(),
      password
    });
    assert.equal(withoutPlan.status, 422, JSON.stringify(withoutPlan.body));

    const free = await request.post("/api/v1/auth/register").send({
      businessName: "FREE Attempt",
      ownerName: "Owner",
      mobile: mobile(),
      password,
      planCode: "FREE",
      billingCycle: "MONTHLY"
    });
    assert.equal(free.status, 422, JSON.stringify(free.body));
  } finally {
    await freeState.restore();
  }
});

test("paid-plan registration: configured trial days create the selected plan in TRIAL with no provider mandate", async () => {
  const isolated = await createIsolatedTrialPlan(14);
  let tenantId: string | null = null;

  try {
    const { response, ownerMobile, ownerEmail } = await register(isolated.plan.code);
    assert.equal(response.status, 201, JSON.stringify(response.body));
    const registrationUser = response.body.data.user;
    assert.equal(registrationUser.fullName, "Owner");
    assert.equal(registrationUser.mobile, ownerMobile);
    assert.equal(registrationUser.email, ownerEmail);
    assert.equal(registrationUser.role?.name, "Owner");
    assert.equal(response.body.data.subscription.planCode, isolated.plan.code);
    assert.equal(response.body.data.subscription.status, "TRIAL");
    assert.equal(response.body.data.subscription.requiresPaymentBeforeUse, false);
    assert.ok(response.body.data.subscription.trialEndsAt);

    const user = await prisma.user.findUniqueOrThrow({ where: { mobile: ownerMobile } });
    tenantId = user.tenantId;
    const subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: user.tenantId }, include: { plan: true } });
    assert.equal(subscription.plan.code, isolated.plan.code);
    assert.equal(subscription.status, "TRIAL");
    assert.ok(subscription.trialStartedAt);
    assert.ok(subscription.trialEndsAt);
    assert.equal(subscription.currentPeriodStart, null);
    assert.equal(subscription.currentPeriodEnd, null);
    const trialDuration = subscription.trialEndsAt!.getTime() - subscription.trialStartedAt!.getTime();
    assert.equal(trialDuration, 14 * 24 * 60 * 60 * 1000);

    const providerRows = await prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*)::bigint AS "count"
      FROM billing."ProviderSubscription"
      WHERE "tenantId" = ${user.tenantId}::uuid
    `;
    assert.equal(Number(providerRows[0]?.count ?? 0), 0, "cardless trial registration must not create a provider mandate");

    const event = await prisma.subscriptionEvent.findFirst({
      where: { tenantId: user.tenantId, subscriptionId: subscription.id, eventType: "TRIAL_STARTED" }
    });
    assert.ok(event);
    const metadata = event!.metadata as Record<string, unknown>;
    assert.equal(metadata.planCode, isolated.plan.code);
    assert.equal(metadata.trialDays, 14);
    assert.equal(typeof metadata.trialStartedAt, "string");
    assert.equal(typeof metadata.trialEndsAt, "string");

    const tenantReview = await request.get("/api/v1/tenants/me").set("Authorization", `Bearer ${response.body.data.accessToken}`);
    assert.equal(tenantReview.status, 200, JSON.stringify(tenantReview.body));
  } finally {
    await cleanupIsolatedTrialPlan(isolated.plan.id, isolated.priceVersionId, tenantId);
  }
});

test("paid-plan registration: zero trial days require payment and block normal tenant access", async () => {
  const isolated = await createIsolatedTrialPlan(0);
  let tenantId: string | null = null;

  try {
    const { response, ownerMobile } = await register(isolated.plan.code);
    assert.equal(response.status, 201, JSON.stringify(response.body));
    assert.equal(response.body.data.subscription.planCode, isolated.plan.code);
    assert.equal(response.body.data.subscription.status, "EXPIRED");
    assert.equal(response.body.data.subscription.trialEndsAt, null);
    assert.equal(response.body.data.subscription.requiresPaymentBeforeUse, true);

    const user = await prisma.user.findUniqueOrThrow({ where: { mobile: ownerMobile } });
    tenantId = user.tenantId;
    const subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: user.tenantId } });
    assert.equal(subscription.status, "EXPIRED");
    assert.equal(subscription.trialStartedAt, null);
    assert.equal(subscription.trialEndsAt, null);
    assert.equal(subscription.currentPeriodStart, null);
    assert.equal(subscription.currentPeriodEnd, null);

    const blocked = await request.get("/api/v1/tenants/me").set("Authorization", `Bearer ${response.body.data.accessToken}`);
    assert.equal(blocked.status, 403, JSON.stringify(blocked.body));
    assert.equal(blocked.body.error.code, "SUBSCRIPTION_PAYMENT_REQUIRED");

    const billingState = await request.get("/api/v1/subscription/me").set("Authorization", `Bearer ${response.body.data.accessToken}`);
    assert.equal(billingState.status, 200, JSON.stringify(billingState.body));
    assert.equal(billingState.body.data.effectiveStatus, "EXPIRED");

    const event = await prisma.subscriptionEvent.findFirst({
      where: { tenantId: user.tenantId, subscriptionId: subscription.id, eventType: "PAID_PLAN_PAYMENT_REQUIRED" }
    });
    assert.ok(event);
  } finally {
    await cleanupIsolatedTrialPlan(isolated.plan.id, isolated.priceVersionId, tenantId);
  }
});
