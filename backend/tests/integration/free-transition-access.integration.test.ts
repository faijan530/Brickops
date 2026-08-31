import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Prisma } from "@prisma/client";
import supertest from "supertest";
import { app } from "../../src/app";
import { config } from "../../src/core/config";
import { prisma } from "../../src/core/prisma/client";
import { disableFreeAcquisitionForTest } from "../helpers/free-plan-test.utils";
import { ensureTestTrialPlan, TEST_TRIAL_BILLING_CYCLE, TEST_TRIAL_PLAN_CODE } from "../helpers/vendor-test.utils";

const request = supertest(app);
const password = "Password@123";
const mobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

async function createAcquisitionPlan() {
  const code = `FREE_TRANSITION_ACQ_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const plan = await prisma.saasPlan.create({
    data: {
      code,
      name: "Transition Acquisition Plan",
      billingCycle: "MONTHLY",
      price: 999,
      currency: "INR",
      trialDays: 30,
      maxPlants: 20,
      maxUsers: 100,
      features: { advancedReports: true, exports: true },
      status: "ACTIVE",
      isPublic: true,
      sortOrder: 989
    }
  });
  const priceVersionId = randomUUID();
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."SaasPriceVersion" (
      "id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault", "validFrom", "createdAt"
    ) VALUES (
      ${priceVersionId}::uuid, ${plan.id}::uuid, 1, 'MONTHLY'::public."SaasBillingCycle", 999, 'INR', 'EXCLUSIVE', true,
      CURRENT_TIMESTAMP - INTERVAL '1 minute', CURRENT_TIMESTAMP
    )
  `);
  return { plan, priceVersionId };
}

async function createPaidPlan() {
  const code = `FREE_TRANSITION_PAID_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const plan = await prisma.saasPlan.create({
    data: {
      code,
      name: "Transition Paid Plan",
      billingCycle: "MONTHLY",
      price: 499,
      currency: "INR",
      trialDays: 7,
      maxPlants: 1,
      maxUsers: 10,
      features: { advancedReports: true, exports: true },
      status: "ACTIVE",
      isPublic: true,
      sortOrder: 990
    }
  });
  const priceVersionId = randomUUID();
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."SaasPriceVersion" (
      "id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault", "validFrom", "createdAt"
    ) VALUES (
      ${priceVersionId}::uuid, ${plan.id}::uuid, 1, 'MONTHLY'::public."SaasBillingCycle", 499, 'INR', 'EXCLUSIVE', true,
      CURRENT_TIMESTAMP - INTERVAL '1 minute', CURRENT_TIMESTAMP
    )
  `);
  return { plan, priceVersionId };
}

test("historical FREE transition: temporary access works with legacy lifecycle timestamps, expires exactly, and paid activation does not grant a second trial", async () => {
  const correctiveMigration = readFileSync(
    resolve(process.cwd(), "prisma/migrations/20260824141500_free_transition_production_eligibility/migration.sql"),
    "utf8"
  );
  assert.doesNotMatch(correctiveMigration, /currentPeriodStart"\s+IS\s+NULL/i, "corrective migration must not exclude legacy FREE rows with currentPeriodStart");
  assert.match(correctiveMigration, /FREE_TRANSITION_ACCESS_GRANTED/);
  assert.match(correctiveMigration, /NOT EXISTS/);

  const oldProvider = config.BILLING_PROVIDER;
  const oldRate = config.BILLING_GST_RATE_BPS;
  (config as any).BILLING_PROVIDER = "stub";
  (config as any).BILLING_GST_RATE_BPS = 0;

  // Use isolated acquisition/commercial plans and pin FREE to its production transition state
  // so this suite cannot inherit public/active FREE state from another integration test.
  await ensureTestTrialPlan();
  const freeState = await disableFreeAcquisitionForTest();
  const acquisition = await createAcquisitionPlan();
  const paid = await createPaidPlan();
  const ownerMobile = mobile();
  let tenantId: string | null = null;

  try {
    const register = await request.post("/api/v1/auth/register").send({
      businessName: "Historical Free Transition Tenant",
      ownerName: "Owner",
      mobile: ownerMobile,
      password,
      planCode: acquisition.plan.code,
      billingCycle: TEST_TRIAL_BILLING_CYCLE
    });
    assert.equal(register.status, 201, JSON.stringify(register.body));
    const token = register.body.data.accessToken as string;
    const headers = { Authorization: `Bearer ${token}` };
    const user = await prisma.user.findUniqueOrThrow({ where: { mobile: ownerMobile } });
    tenantId = user.tenantId;

    const freePlan = await prisma.saasPlan.findUniqueOrThrow({ where: { code: "FREE" } });
    assert.equal(freePlan.isPublic, false, "transition must not reactivate FREE acquisition");
    assert.equal(freePlan.status, "INACTIVE", "transition must not reactivate the FREE plan");

    const transitionStart = new Date();
    const transitionEnd = new Date(transitionStart.getTime() + 10 * 24 * 60 * 60 * 1000);
    const legacyFreePeriodStart = new Date(transitionStart.getTime() - 30 * 24 * 60 * 60 * 1000);
    await prisma.tenantSubscription.update({
      where: { tenantId },
      data: {
        planId: freePlan.id,
        status: "TRIAL",
        trialStartedAt: transitionStart,
        trialEndsAt: transitionEnd,
        currentPeriodStart: legacyFreePeriodStart,
        currentPeriodEnd: null,
        graceEndsAt: null,
        cancelAtPeriodEnd: false,
        cancelledAt: null,
        suspendedAt: null,
        suspensionReason: null
      }
    });

    const duringTransition = await request.get("/api/v1/tenants/me").set(headers);
    assert.equal(duringTransition.status, 200, JSON.stringify(duringTransition.body));

    const transitionState = await request.get("/api/v1/subscription/me").set(headers);
    assert.equal(transitionState.status, 200, JSON.stringify(transitionState.body));
    assert.equal(transitionState.body.data.plan.code, "FREE");
    assert.equal(transitionState.body.data.effectiveStatus, "TRIAL");
    assert.ok(transitionState.body.data.currentPeriodStart, "legacy FREE currentPeriodStart may remain populated during transition");
    assert.equal(new Date(transitionState.body.data.trialEndsAt).getTime() - new Date(transitionState.body.data.trialStartedAt).getTime(), 10 * 24 * 60 * 60 * 1000);

    await prisma.tenantSubscription.update({
      where: { tenantId },
      data: { trialEndsAt: new Date(Date.now() - 1) }
    });
    const expiredAccess = await request.get("/api/v1/tenants/me").set(headers);
    assert.equal(expiredAccess.status, 403, JSON.stringify(expiredAccess.body));
    assert.equal(expiredAccess.body.error?.code ?? expiredAccess.body.errorCode, "SUBSCRIPTION_TRIAL_EXPIRED");

    await prisma.tenantSubscription.update({
      where: { tenantId },
      data: {
        status: "TRIAL",
        trialStartedAt: transitionStart,
        trialEndsAt: transitionEnd
      }
    });

    const checkout = await request.post("/api/v1/subscription/checkout").set(headers).send({
      planCode: paid.plan.code,
      billingCycle: "MONTHLY",
      idempotencyKey: `free-transition-checkout-${randomUUID()}`
    });
    assert.equal(checkout.status, 201, JSON.stringify(checkout.body));
    const checkoutId = checkout.body.data.checkout.id as string;
    const providerSubscriptionId = checkout.body.data.providerCheckout.providerSubscriptionId as string;
    const providerPaymentId = `pay_stub_${checkoutId.replace(/-/g, "")}`;

    const confirmed = await request.post(`/api/v1/subscription/checkout/${checkoutId}/confirm`).set(headers).send({
      providerSubscriptionId,
      providerPaymentId,
      providerSignature: "stub-valid-signature"
    });
    assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body));
    assert.equal(confirmed.body.data.subscription.status, "ACTIVE");
    assert.equal(confirmed.body.data.subscription.planCode, paid.plan.code);

    const activated = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId }, include: { plan: true } });
    assert.equal(activated.plan.code, paid.plan.code);
    assert.equal(activated.status, "ACTIVE");
    assert.equal(activated.trialStartedAt, null, "paid activation must clear the transition start");
    assert.equal(activated.trialEndsAt, null, "paid activation must not grant the target plan's configured 7-day trial");
    assert.ok(activated.currentPeriodStart);
    assert.ok(activated.currentPeriodEnd);
    assert.notEqual(activated.currentPeriodStart!.getTime(), legacyFreePeriodStart.getTime(), "paid activation must replace the legacy FREE period start");

    const operationalAfterPayment = await request.get("/api/v1/tenants/me").set(headers);
    assert.equal(operationalAfterPayment.status, 200, JSON.stringify(operationalAfterPayment.body));
  } finally {
    if (tenantId) {
      const fallbackPlan = await prisma.saasPlan.findUniqueOrThrow({ where: { code: TEST_TRIAL_PLAN_CODE } });
      const now = new Date();
      await prisma.tenantSubscription.updateMany({
        where: { tenantId },
        data: {
          planId: fallbackPlan.id,
          status: "TRIAL",
          trialStartedAt: now,
          trialEndsAt: new Date(now.getTime() + fallbackPlan.trialDays * 24 * 60 * 60 * 1000),
          currentPeriodStart: null,
          currentPeriodEnd: null,
          graceEndsAt: null,
          cancelAtPeriodEnd: false,
          cancelledAt: null,
          suspendedAt: null,
          suspensionReason: null
        }
      });
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."PaymentReceipt" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingPayment" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionInvoice" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionChangeRequest" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."ProviderSubscription" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."CheckoutSession" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingAccount" WHERE "tenantId" = ${tenantId}::uuid`);
    }
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPriceVersion" WHERE "id" = ${paid.priceVersionId}::uuid`);
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPriceVersion" WHERE "id" = ${acquisition.priceVersionId}::uuid`);
    await prisma.saasPlan.deleteMany({ where: { id: { in: [paid.plan.id, acquisition.plan.id] } } });
    await freeState.restore();
    (config as any).BILLING_PROVIDER = oldProvider;
    (config as any).BILLING_GST_RATE_BPS = oldRate;
  }
});
