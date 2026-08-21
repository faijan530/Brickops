import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import supertest from "supertest";
import { app } from "../../src/app";
import { config } from "../../src/core/config";
import { prisma } from "../../src/core/prisma/client";
import { ensureTestTrialPlan, TEST_TRIAL_BILLING_CYCLE, TEST_TRIAL_PLAN_CODE } from "../helpers/vendor-test.utils";

const request = supertest(app);
const password = "Password@123";
const mobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

async function seedPlan(code: string, name: string, sortOrder: number, amount: number) {
  const plan = await prisma.saasPlan.create({ data: { code, name, billingCycle: "MONTHLY", price: amount, currency: "INR", trialDays: 0, maxPlants: 1, maxUsers: 10, features: {}, status: "ACTIVE", isPublic: true, sortOrder } });
  const priceVersionId = randomUUID();
  await prisma.$executeRaw(Prisma.sql`INSERT INTO billing."SaasPriceVersion" ("id","planId","version","billingCycle","amount","currency","taxBehavior","isDefault","validFrom","createdAt") VALUES (${priceVersionId}::uuid,${plan.id}::uuid,1,'MONTHLY'::public."SaasBillingCycle",${amount},'INR','EXCLUSIVE',true,CURRENT_TIMESTAMP - INTERVAL '1 minute',CURRENT_TIMESTAMP)`);
  return { plan, priceVersionId };
}

async function registerLogin() {
  await ensureTestTrialPlan();
  const ownerMobile = mobile();
  const registration = await request.post("/api/v1/auth/register").send({
    businessName: "P2A03 Safety Tenant",
    ownerName: "Owner",
    mobile: ownerMobile,
    password,
    planCode: TEST_TRIAL_PLAN_CODE,
    billingCycle: TEST_TRIAL_BILLING_CYCLE
  });
  assert.equal(registration.status, 201, JSON.stringify(registration.body));
  const login = await request.post("/api/v1/auth/login").send({ identifier: ownerMobile, password });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  const user = await prisma.user.findUniqueOrThrow({ where: { mobile: ownerMobile } });
  return { tenantId: user.tenantId, token: (login.body.data.accessToken ?? login.body.data.tokens?.accessToken) as string };
}

async function restoreTestTrial(tenantId: string) {
  await ensureTestTrialPlan();
  const trialPlan = await prisma.saasPlan.findUniqueOrThrow({ where: { code: TEST_TRIAL_PLAN_CODE } });
  const trialStartedAt = new Date();
  const trialEndsAt = new Date(trialStartedAt.getTime() + trialPlan.trialDays * 24 * 60 * 60 * 1000);
  await prisma.tenantSubscription.updateMany({
    where: { tenantId },
    data: {
      planId: trialPlan.id,
      status: "TRIAL",
      trialStartedAt,
      trialEndsAt,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      graceEndsAt: null,
      cancelAtPeriodEnd: false,
      cancelledAt: null,
      suspendedAt: null,
      suspensionReason: null
    }
  });
}

test("P2A-03 billing change safety: paid checkout bypasses are blocked, UPI needs replacement auth, unhealthy mandate must recover first", async () => {
  const oldProvider = config.BILLING_PROVIDER;
  (config as any).BILLING_PROVIDER = "stub";
  const high = await seedPlan(`P2A03_SAFE_HIGH_${Date.now()}`, "P2A03 Safe High", 900, 4000);
  const low = await seedPlan(`P2A03_SAFE_LOW_${Date.now()}`, "P2A03 Safe Low", 800, 2000);
  let tenantId: string | null = null;

  try {
    const auth = await registerLogin(); tenantId = auth.tenantId;
    const headers = { Authorization: `Bearer ${auth.token}` };
    const subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } });
    const periodStart = new Date(); const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await prisma.tenantSubscription.update({ where: { tenantId }, data: { planId: high.plan.id, status: "ACTIVE", currentPeriodStart: periodStart, currentPeriodEnd: periodEnd, trialStartedAt: null, trialEndsAt: null } });
    await prisma.$executeRaw(Prisma.sql`INSERT INTO billing."ProviderSubscription" ("id","tenantId","subscriptionId","priceVersionId","provider","providerSubscriptionId","providerPlanId","paymentMethodFamily","status","currentStart","currentEnd","cancelAtPeriodEnd","metadata","createdAt","updatedAt") VALUES (${randomUUID()}::uuid,${tenantId}::uuid,${subscription.id}::uuid,${high.priceVersionId}::uuid,'stub',${`sub_stub_safety_${randomUUID().replace(/-/g, "")}`},'plan_stub_current','upi','ACTIVE',${periodStart},${periodEnd},false,'{}'::jsonb,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`);

    const checkoutSame = await request.post("/api/v1/subscription/checkout").set(headers).send({ planCode: high.plan.code, billingCycle: "MONTHLY", idempotencyKey: `same-plan-${randomUUID()}` });
    assert.equal(checkoutSame.status, 409, JSON.stringify(checkoutSame.body));
    assert.equal(checkoutSame.body.errorCode, "BILLING_PLAN_CHANGE_REQUIRED");

    const checkoutDifferent = await request.post("/api/v1/subscription/checkout").set(headers).send({ planCode: low.plan.code, billingCycle: "MONTHLY", idempotencyKey: `different-plan-${randomUUID()}` });
    assert.equal(checkoutDifferent.status, 409, JSON.stringify(checkoutDifferent.body));
    assert.equal(checkoutDifferent.body.errorCode, "BILLING_PLAN_CHANGE_REQUIRED");

    const preview = await request.post("/api/v1/subscription/change/preview").set(headers).send({ planCode: low.plan.code, billingCycle: "MONTHLY" });
    assert.equal(preview.status, 200, JSON.stringify(preview.body));
    assert.equal(preview.body.data.providerUpdateCapability, "REPLACEMENT_AUTH_REQUIRED");
    assert.equal(preview.body.data.providerReplacementRequired, true);
    assert.equal(preview.body.data.changeType, "DOWNGRADE");

    const confirm = await request.post("/api/v1/subscription/change/confirm").set(headers).send({ planCode: low.plan.code, billingCycle: "MONTHLY", idempotencyKey: `upi-change-${randomUUID()}` });
    assert.equal(confirm.status, 409, JSON.stringify(confirm.body));
    assert.equal(confirm.body.errorCode, "BILLING_REPLACEMENT_AUTH_REQUIRED");

    // Keep the paid subscription ACTIVE and make only the provider mandate unhealthy so
    // this scenario exercises the payment-recovery guard instead of the non-active-plan guard.
    await prisma.$executeRaw(Prisma.sql`UPDATE billing."ProviderSubscription" SET "status"='PENDING' WHERE "tenantId"=${tenantId}::uuid`);
    const unhealthyPreview = await request.post("/api/v1/subscription/change/preview").set(headers).send({ planCode: low.plan.code, billingCycle: "MONTHLY" });
    assert.equal(unhealthyPreview.status, 409, JSON.stringify(unhealthyPreview.body));
    assert.equal(unhealthyPreview.body.errorCode, "BILLING_PAYMENT_RECOVERY_REQUIRED");
    const unhealthyConfirm = await request.post("/api/v1/subscription/change/confirm").set(headers).send({ planCode: low.plan.code, billingCycle: "MONTHLY", idempotencyKey: `unhealthy-change-${randomUUID()}` });
    assert.equal(unhealthyConfirm.status, 409, JSON.stringify(unhealthyConfirm.body));
    assert.equal(unhealthyConfirm.body.errorCode, "BILLING_PAYMENT_RECOVERY_REQUIRED");

    const after = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } });
    assert.equal(after.planId, high.plan.id, "unsafe plan-change attempts must leave the existing paid plan intact");
    const pendingChanges = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`SELECT COUNT(*)::bigint AS "count" FROM billing."SubscriptionChangeRequest" WHERE "tenantId"=${tenantId}::uuid AND "status" IN ('PENDING','PROVIDER_PENDING','AWAITING_AUTH','SCHEDULED')`);
    assert.equal(Number(pendingChanges[0]?.count ?? 0), 0);
  } finally {
    if (tenantId) {
      await restoreTestTrial(tenantId);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionInvoice" WHERE "tenantId"=${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."PaymentReceipt" WHERE "tenantId"=${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingPayment" WHERE "tenantId"=${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionChangeRequest" WHERE "tenantId"=${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."ProviderSubscription" WHERE "tenantId"=${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."CheckoutSession" WHERE "tenantId"=${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingAccount" WHERE "tenantId"=${tenantId}::uuid`);
    }
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPriceVersion" WHERE "id" IN (${high.priceVersionId}::uuid,${low.priceVersionId}::uuid)`);
    await prisma.saasPlan.deleteMany({ where: { id: { in: [high.plan.id, low.plan.id] } } });
    (config as any).BILLING_PROVIDER = oldProvider;
  }
});
