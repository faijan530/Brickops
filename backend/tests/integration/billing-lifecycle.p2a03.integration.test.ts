import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import supertest from "supertest";
import { app } from "../../src/app";
import { config } from "../../src/core/config";
import { prisma } from "../../src/core/prisma/client";
import { BillingCancellationService } from "../../src/modules/billing/service/billing-cancellation.service";
import { BillingChangeReconciliationService } from "../../src/modules/billing/service/billing-change-reconciliation.service";
import { BillingChangeService } from "../../src/modules/billing/service/billing-change.service";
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
      features: { advancedReports: true, exports: true },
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

async function registerTenant() {
  await ensureTestTrialPlan();
  const ownerMobile = mobile();
  const register = await request.post("/api/v1/auth/register").send({
    businessName: "P2A03 Lifecycle Tenant",
    ownerName: "Lifecycle Owner",
    mobile: ownerMobile,
    password,
    planCode: TEST_TRIAL_PLAN_CODE,
    billingCycle: TEST_TRIAL_BILLING_CYCLE
  });
  assert.equal(register.status, 201, JSON.stringify(register.body));
  const user = await prisma.user.findUniqueOrThrow({ where: { mobile: ownerMobile } });
  return user.tenantId;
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

test("P2A-03 lifecycle: cycle-end upgrade is undoable and paid cancellation ends as CANCELLED without FREE fallback", async () => {
  const oldProvider = config.BILLING_PROVIDER;
  const oldRate = config.BILLING_GST_RATE_BPS;
  (config as any).BILLING_PROVIDER = "stub";
  (config as any).BILLING_GST_RATE_BPS = 0;

  const current = await createPublicPlan(`P2A03_CURRENT_${Date.now()}`, "Current Paid", 700, 2500);
  const higher = await createPublicPlan(`P2A03_HIGHER_${Date.now()}`, "Higher Paid", 800, 4500);
  let tenantId: string | null = null;
  let providerSubscriptionId: string | null = null;

  try {
    tenantId = await registerTenant();
    const subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } });
    const periodEnd = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);
    await prisma.tenantSubscription.update({
      where: { tenantId },
      data: {
        planId: current.plan.id,
        status: "ACTIVE",
        trialStartedAt: null,
        trialEndsAt: null,
        currentPeriodStart: new Date(),
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false
      }
    });

    providerSubscriptionId = `sub_stub_${randomUUID().replace(/-/g, "")}`;
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO billing."ProviderSubscription" (
        "id", "tenantId", "subscriptionId", "priceVersionId", "provider", "providerSubscriptionId", "providerPlanId",
        "paymentMethodFamily", "status", "currentStart", "currentEnd", "cancelAtPeriodEnd", "metadata", "createdAt", "updatedAt"
      ) VALUES (
        ${randomUUID()}::uuid, ${tenantId}::uuid, ${subscription.id}::uuid, ${current.priceVersionId}::uuid, 'stub', ${providerSubscriptionId},
        ${`plan_stub_${current.priceVersionId.replace(/-/g, "").slice(0, 18)}`}, 'card', 'ACTIVE', CURRENT_TIMESTAMP, ${periodEnd}, false,
        '{}'::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `);

    const changes = new BillingChangeService();
    const preview = await changes.preview(tenantId, { planCode: higher.plan.code, billingCycle: "MONTHLY" });
    assert.equal(preview.changeType, "UPGRADE");
    assert.equal(preview.confirmationReady, true);
    assert.equal(preview.commercialAdjustment, "NONE_AT_CYCLE_END");

    const scheduled = await changes.confirm(tenantId, {
      planCode: higher.plan.code,
      billingCycle: "MONTHLY",
      idempotencyKey: `upgrade-${randomUUID()}`
    });
    assert.equal(scheduled.status, "SCHEDULED");
    assert.equal(scheduled.changeType, "UPGRADE");
    assert.equal(scheduled.currentPlanRemainsActive, true);

    let currentSubscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } });
    assert.equal(currentSubscription.planId, current.plan.id, "upgrade must not change entitlements before cycle end");

    const undone = await changes.cancelScheduledPlanChange(tenantId);
    assert.equal(undone.status, "CANCELLED");
    currentSubscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } });
    assert.equal(currentSubscription.planId, current.plan.id);

    const cancellationKey = `cancel-${randomUUID()}`;
    const cancellations = new BillingCancellationService();
    const cancellation = await cancellations.scheduleAtPeriodEnd(tenantId, { idempotencyKey: cancellationKey });
    assert.equal(cancellation.status, "SCHEDULED");
    assert.equal(cancellation.currentPlanRemainsActive, true);
    assert.equal(cancellation.accessAfterPeriod, "CANCELLED");

    const cancellationReplay = await cancellations.scheduleAtPeriodEnd(tenantId, { idempotencyKey: cancellationKey });
    assert.equal(cancellationReplay.status, "SCHEDULED");
    assert.equal(cancellationReplay.changeRequestId, cancellation.changeRequestId);
    assert.equal(await prisma.subscriptionEvent.count({ where: { tenantId, eventType: "CANCELLATION_SCHEDULED", idempotencyKey: `cancellation-scheduled-${cancellation.changeRequestId}` } }), 1);

    currentSubscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } });
    assert.equal(currentSubscription.planId, current.plan.id);
    assert.equal(currentSubscription.cancelAtPeriodEnd, true);

    const cancellationRequest = await prisma.$queryRaw<Array<{ changeType: string; status: string; fromPlanId: string; toPlanId: string }>>(Prisma.sql`
      SELECT "changeType", "status", "fromPlanId", "toPlanId"
      FROM billing."SubscriptionChangeRequest"
      WHERE "id" = ${cancellation.changeRequestId}::uuid
    `);
    assert.equal(cancellationRequest[0]?.changeType, "CANCEL");
    assert.equal(cancellationRequest[0]?.status, "SCHEDULED");
    assert.equal(cancellationRequest[0]?.fromPlanId, current.plan.id);
    assert.equal(cancellationRequest[0]?.toPlanId, current.plan.id);

    const reconciliation = new BillingChangeReconciliationService();
    const applied = await reconciliation.reconcileProviderSubscriptionCancelled({
      provider: "stub",
      providerSubscriptionId,
      eventCreatedAt: new Date(),
      providerEventId: `evt-cancel-${randomUUID()}`
    });
    assert.equal(applied.applied, true);
    assert.equal(applied.planId, current.plan.id);
    assert.equal(applied.status, "CANCELLED");

    const finalSubscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId }, include: { plan: true } });
    assert.equal(finalSubscription.plan.code, current.plan.code);
    assert.equal(finalSubscription.status, "CANCELLED");
    assert.equal(finalSubscription.cancelAtPeriodEnd, false);
    assert.ok(finalSubscription.cancelledAt);

    const completed = await prisma.$queryRaw<Array<{ changeType: string; status: string }>>(Prisma.sql`
      SELECT "changeType", "status" FROM billing."SubscriptionChangeRequest"
      WHERE "tenantId" = ${tenantId}::uuid ORDER BY "createdAt" ASC
    `);
    assert.equal(completed.some((row) => row.changeType === "UPGRADE" && row.status === "CANCELLED"), true);
    assert.equal(completed.some((row) => row.changeType === "CANCEL" && row.status === "COMPLETED"), true);
    assert.equal(completed.some((row) => row.changeType === "TO_FREE"), false);
  } finally {
    if (tenantId) {
      await restoreTestTrial(tenantId);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionChangeRequest" WHERE "tenantId" = ${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."ProviderSubscription" WHERE "tenantId" = ${tenantId}::uuid`);
    }
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPriceVersion" WHERE "id" IN (${current.priceVersionId}::uuid, ${higher.priceVersionId}::uuid)`);
    await prisma.saasPlan.deleteMany({ where: { id: { in: [current.plan.id, higher.plan.id] } } });
    (config as any).BILLING_PROVIDER = oldProvider;
    (config as any).BILLING_GST_RATE_BPS = oldRate;
  }
});
