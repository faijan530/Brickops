import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import supertest from "supertest";
import { app } from "../../src/app";
import { config } from "../../src/core/config";
import { prisma } from "../../src/core/prisma/client";
import { BillingChangeReconciliationService } from "../../src/modules/billing/service/billing-change-reconciliation.service";
import { ensureTestTrialPlan, TEST_TRIAL_BILLING_CYCLE, TEST_TRIAL_PLAN_CODE } from "../helpers/vendor-test.utils";

const request = supertest(app);
const password = "Password@123";
const mobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

async function createPublicPlan(code: string, name: string, sortOrder: number, amount: number) {
  const plan = await prisma.saasPlan.create({
    data: {
      code,
      name,
      billingCycle: "MONTHLY",
      price: amount,
      currency: "INR",
      trialDays: 0,
      maxPlants: 1,
      maxUsers: 10,
      features: { advancedReports: sortOrder > 500 },
      status: "ACTIVE",
      isPublic: true,
      sortOrder
    }
  });
  const priceVersionId = randomUUID();
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."SaasPriceVersion" (
      "id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault", "validFrom", "createdAt"
    ) VALUES (
      ${priceVersionId}::uuid, ${plan.id}::uuid, 1, 'MONTHLY'::public."SaasBillingCycle", ${amount}, 'INR', 'EXCLUSIVE', true,
      CURRENT_TIMESTAMP - INTERVAL '1 minute', CURRENT_TIMESTAMP
    )
  `);
  return { plan, priceVersionId };
}

async function registerAndLogin() {
  await ensureTestTrialPlan();
  const ownerMobile = mobile();
  const register = await request.post("/api/v1/auth/register").send({
    businessName: "P2A03 Billing Change Tenant",
    ownerName: "Owner",
    mobile: ownerMobile,
    password,
    planCode: TEST_TRIAL_PLAN_CODE,
    billingCycle: TEST_TRIAL_BILLING_CYCLE
  });
  assert.equal(register.status, 201, JSON.stringify(register.body));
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

test("P2A-03 billing change: downgrade stays scheduled until provider target plan is effective", async () => {
  const oldProvider = config.BILLING_PROVIDER;
  const oldRate = config.BILLING_GST_RATE_BPS;
  const oldSellerGstin = config.BILLING_SELLER_GSTIN;
  const oldSellerStateCode = config.BILLING_SELLER_STATE_CODE;
  (config as any).BILLING_PROVIDER = "stub";
  (config as any).BILLING_GST_RATE_BPS = 1800;
  (config as any).BILLING_SELLER_GSTIN = "23ABCDE1234F1Z5";
  (config as any).BILLING_SELLER_STATE_CODE = "23";

  const highCode = `P2A03_HIGH_${Date.now()}`;
  const lowCode = `P2A03_LOW_${Date.now()}`;
  const high = await createPublicPlan(highCode, "P2A03 High", 900, 4000);
  const low = await createPublicPlan(lowCode, "P2A03 Low", 800, 2000);
  let tenantId: string | null = null;

  try {
    const auth = await registerAndLogin();
    tenantId = auth.tenantId;
    const headers = { Authorization: `Bearer ${auth.token}` };

    const billingAccount = await request.patch("/api/v1/subscription/billing-account").set(headers).send({
      billingName: "P2A03 Billing Change Tenant",
      billingEmail: "owner@example.com",
      billingMobile: mobile(),
      gstin: "23ABCDE1234F1Z5",
      addressLine1: "Industrial Area",
      city: "Singrauli",
      state: "Madhya Pradesh",
      stateCode: "23",
      postalCode: "486886"
    });
    assert.equal(billingAccount.status, 200, JSON.stringify(billingAccount.body));

    const checkout = await request.post("/api/v1/subscription/checkout").set(headers).send({
      planCode: highCode,
      billingCycle: "MONTHLY",
      idempotencyKey: `initial-${randomUUID()}`
    });
    assert.equal(checkout.status, 201, JSON.stringify(checkout.body));
    const checkoutId = checkout.body.data.checkout.id as string;
    const providerSubscriptionId = checkout.body.data.providerCheckout.providerSubscriptionId as string;
    const providerPaymentId = `pay_stub_${checkoutId.replace(/-/g, "")}`;

    const confirm = await request.post(`/api/v1/subscription/checkout/${checkoutId}/confirm`).set(headers).send({
      providerSubscriptionId,
      providerPaymentId,
      providerSignature: "stub-valid-signature"
    });
    assert.equal(confirm.status, 200, JSON.stringify(confirm.body));

    await prisma.$executeRaw(Prisma.sql`
      UPDATE billing."ProviderSubscription"
      SET "paymentMethodFamily" = 'card'
      WHERE "tenantId" = ${tenantId}::uuid AND "provider" = 'stub' AND "providerSubscriptionId" = ${providerSubscriptionId}
    `);

    const preview = await request.post("/api/v1/subscription/change/preview").set(headers).send({
      planCode: lowCode,
      billingCycle: "MONTHLY"
    });
    assert.equal(preview.status, 200, JSON.stringify(preview.body));
    assert.equal(preview.body.data.changeType, "DOWNGRADE");
    assert.equal(preview.body.data.confirmationReady, true);
    assert.equal(preview.body.data.providerUpdateCapability, "IN_PLACE");

    const idempotencyKey = `downgrade-${randomUUID()}`;
    const scheduled = await request.post("/api/v1/subscription/change/confirm").set(headers).send({
      planCode: lowCode,
      billingCycle: "MONTHLY",
      idempotencyKey
    });
    assert.equal(scheduled.status, 200, JSON.stringify(scheduled.body));
    assert.equal(scheduled.body.data.status, "SCHEDULED");
    assert.equal(scheduled.body.data.currentPlanRemainsActive, true);

    const duplicate = await request.post("/api/v1/subscription/change/confirm").set(headers).send({
      planCode: lowCode,
      billingCycle: "MONTHLY",
      idempotencyKey
    });
    assert.equal(duplicate.status, 200, JSON.stringify(duplicate.body));
    assert.equal(duplicate.body.data.changeRequestId, scheduled.body.data.changeRequestId);

    let subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } });
    assert.equal(subscription.planId, high.plan.id, "scheduled downgrade must not change internal entitlements early");

    const targetPriceRows = await prisma.$queryRaw<Array<{ providerPlanId: string | null }>>(Prisma.sql`
      SELECT "providerPlanId" FROM billing."SaasPriceVersion" WHERE "id" = ${low.priceVersionId}::uuid
    `);
    const targetProviderPlanId = targetPriceRows[0]?.providerPlanId;
    assert.ok(targetProviderPlanId);

    const reconciliation = new BillingChangeReconciliationService();
    const stillScheduled = await reconciliation.reconcileProviderSubscriptionUpdated({
      provider: "stub",
      providerSubscriptionId,
      providerPlanId: targetProviderPlanId,
      hasScheduledChanges: true,
      currentStart: new Date(),
      currentEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      eventCreatedAt: new Date(),
      providerEventId: `evt-scheduled-${randomUUID()}`
    });
    assert.equal(stillScheduled.applied, false);
    subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } });
    assert.equal(subscription.planId, high.plan.id);

    const effectiveEventId = `evt-effective-${randomUUID()}`;
    const effective = await reconciliation.reconcileProviderSubscriptionUpdated({
      provider: "stub",
      providerSubscriptionId,
      providerPlanId: targetProviderPlanId,
      hasScheduledChanges: false,
      currentStart: new Date(),
      currentEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      eventCreatedAt: new Date(),
      providerEventId: effectiveEventId
    });
    assert.equal(effective.applied, true);
    subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } });
    assert.equal(subscription.planId, low.plan.id, "internal plan changes only after provider target becomes effective");

    const repeated = await reconciliation.reconcileProviderSubscriptionUpdated({
      provider: "stub",
      providerSubscriptionId,
      providerPlanId: targetProviderPlanId,
      hasScheduledChanges: false,
      currentStart: new Date(),
      currentEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      eventCreatedAt: new Date(),
      providerEventId: effectiveEventId
    });
    assert.equal(repeated.applied, false);

    const changeRows = await prisma.$queryRaw<Array<{ status: string }>>(Prisma.sql`
      SELECT "status" FROM billing."SubscriptionChangeRequest" WHERE "id" = ${scheduled.body.data.changeRequestId}::uuid
    `);
    assert.equal(changeRows[0]?.status, "COMPLETED");
  } finally {
    if (tenantId) {
      await restoreTestTrial(tenantId);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."PaymentReceipt" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingPayment" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionInvoice" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionChangeRequest" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."ProviderSubscription" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."CheckoutSession" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingAccount" WHERE "tenantId" = ${tenantId}::uuid`);
    }
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPriceVersion" WHERE "id" IN (${high.priceVersionId}::uuid, ${low.priceVersionId}::uuid)`);
    await prisma.saasPlan.deleteMany({ where: { id: { in: [high.plan.id, low.plan.id] } } });
    (config as any).BILLING_PROVIDER = oldProvider;
    (config as any).BILLING_GST_RATE_BPS = oldRate;
    (config as any).BILLING_SELLER_GSTIN = oldSellerGstin;
    (config as any).BILLING_SELLER_STATE_CODE = oldSellerStateCode;
  }
});
