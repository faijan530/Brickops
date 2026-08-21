import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import supertest from "supertest";
import { app } from "../../src/app";
import { config } from "../../src/core/config";
import { prisma } from "../../src/core/prisma/client";
import { getBillingProvider } from "../../src/modules/billing/provider/billing-provider.factory";
import { runBillingReconciliationOnce } from "../../src/modules/billing/service/billing-reconciliation.worker";
import { ensureTestTrialPlan, TEST_TRIAL_BILLING_CYCLE, TEST_TRIAL_PLAN_CODE } from "../helpers/vendor-test.utils";

const request = supertest(app);
const password = "Password@123";
const mobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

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

test("P2A-03 billing recovery: owner recovers failed payment and worker repairs a missed paid event idempotently", async () => {
  const oldProvider = config.BILLING_PROVIDER;
  const oldRate = config.BILLING_GST_RATE_BPS;
  (config as any).BILLING_PROVIDER = "stub";
  (config as any).BILLING_GST_RATE_BPS = 0;
  await ensureTestTrialPlan();
  const code = `P2A03_RECOVERY_${Date.now()}`;
  const plan = await prisma.saasPlan.create({ data: { code, name: "Recovery Plan", billingCycle: "MONTHLY", price: 2500, currency: "INR", trialDays: 0, maxPlants: 1, maxUsers: 10, features: {}, status: "ACTIVE", isPublic: true, sortOrder: 880 } });
  const priceVersionId = randomUUID();
  await prisma.$executeRaw(Prisma.sql`INSERT INTO billing."SaasPriceVersion" ("id","planId","version","billingCycle","amount","currency","taxBehavior","isDefault","validFrom","createdAt") VALUES (${priceVersionId}::uuid,${plan.id}::uuid,1,'MONTHLY'::public."SaasBillingCycle",2500,'INR','EXCLUSIVE',true,CURRENT_TIMESTAMP - INTERVAL '1 minute',CURRENT_TIMESTAMP)`);
  let tenantId: string | null = null;
  try {
    const ownerMobile = mobile();
    const registration = await request.post("/api/v1/auth/register").send({
      businessName: "Recovery Bricks",
      ownerName: "Owner",
      mobile: ownerMobile,
      password,
      planCode: TEST_TRIAL_PLAN_CODE,
      billingCycle: TEST_TRIAL_BILLING_CYCLE
    });
    assert.equal(registration.status, 201, JSON.stringify(registration.body));
    const login = await request.post("/api/v1/auth/login").send({ identifier: ownerMobile, password });
    assert.equal(login.status, 200, JSON.stringify(login.body));
    const user = await prisma.user.findUniqueOrThrow({ where: { mobile: ownerMobile } }); tenantId = user.tenantId;
    const headers = { Authorization: `Bearer ${login.body.data.accessToken ?? login.body.data.tokens?.accessToken}` };
    const profile = await request.patch("/api/v1/subscription/billing-account").set(headers).send({ billingName: "Recovery Bricks", billingEmail: "recovery@example.com", billingMobile: mobile(), addressLine1: "Industrial Area", city: "Singrauli", state: "Madhya Pradesh", stateCode: "23", postalCode: "486886" });
    assert.equal(profile.status, 200, JSON.stringify(profile.body));

    const checkout = await request.post("/api/v1/subscription/checkout").set(headers).send({ planCode: code, billingCycle: "MONTHLY", idempotencyKey: `initial-${randomUUID()}` });
    assert.equal(checkout.status, 201, JSON.stringify(checkout.body));
    const checkoutId = checkout.body.data.checkout.id as string;
    const providerSubscriptionId = checkout.body.data.providerCheckout.providerSubscriptionId as string;
    const initialPaymentId = `pay_stub_${checkoutId.replace(/-/g, "")}`;
    const confirmed = await request.post(`/api/v1/subscription/checkout/${checkoutId}/confirm`).set(headers).send({ providerSubscriptionId, providerPaymentId: initialPaymentId, providerSignature: "stub-valid-signature" });
    assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body));

    await prisma.tenantSubscription.update({ where: { tenantId }, data: { status: "PAST_DUE" } });
    await prisma.$executeRaw(Prisma.sql`UPDATE billing."ProviderSubscription" SET "status"='PENDING', "updatedAt"=CURRENT_TIMESTAMP WHERE "tenantId"=${tenantId}::uuid AND "providerSubscriptionId"=${providerSubscriptionId}`);
    const attention = await request.get("/api/v1/subscription/me").set(headers);
    assert.equal(attention.status, 200); assert.equal(attention.body.data.paymentRecoveryRequired, true);

    const start = await request.post("/api/v1/subscription/payment-method/change").set(headers).send({ idempotencyKey: `recover-${randomUUID()}` });
    assert.equal(start.status, 200, JSON.stringify(start.body)); assert.equal(start.body.data.checkout.mode, "CHECKOUT");
    const recoveryPaymentId = `pay_stub_recovery_${randomUUID().replace(/-/g, "")}`;
    const recovery = await request.post("/api/v1/subscription/payment-method/change/confirm").set(headers).send({ providerSubscriptionId, providerPaymentId: recoveryPaymentId, providerSignature: "stub-valid-signature" });
    assert.equal(recovery.status, 200, JSON.stringify(recovery.body)); assert.equal(recovery.body.data.restored, true);
    assert.equal((await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } })).status, "ACTIVE");

    const repeated = await request.post("/api/v1/subscription/payment-method/change/confirm").set(headers).send({ providerSubscriptionId, providerPaymentId: recoveryPaymentId, providerSignature: "stub-valid-signature" });
    assert.equal(repeated.status, 200, JSON.stringify(repeated.body));
    const recoveryPayments = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`SELECT COUNT(*)::bigint AS "count" FROM billing."BillingPayment" WHERE "tenantId"=${tenantId}::uuid AND "providerPaymentId"=${recoveryPaymentId}`);
    assert.equal(Number(recoveryPayments[0]?.count ?? 0), 1);

    // Simulate a successful provider charge whose webhook was lost. The worker must
    // discover the latest paid provider record, persist it exactly once and restore access.
    const missedPaymentId = `pay_stub_worker_${randomUUID().replace(/-/g, "")}`;
    const provider = getBillingProvider();
    assert.equal(await provider.verifyCheckout({ providerSubscriptionId, providerPaymentId: missedPaymentId, providerSignature: "stub-valid-signature" }), true);
    await prisma.tenantSubscription.update({ where: { tenantId }, data: { status: "PAST_DUE" } });
    await prisma.$executeRaw(Prisma.sql`UPDATE billing."ProviderSubscription" SET "status"='PENDING', "updatedAt"=CURRENT_TIMESTAMP WHERE "tenantId"=${tenantId}::uuid AND "providerSubscriptionId"=${providerSubscriptionId}`);
    const worker = await runBillingReconciliationOnce();
    assert.ok(worker.processed >= 1, JSON.stringify(worker));
    assert.equal((await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } })).status, "ACTIVE");
    await runBillingReconciliationOnce();
    const workerPayments = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`SELECT COUNT(*)::bigint AS "count" FROM billing."BillingPayment" WHERE "tenantId"=${tenantId}::uuid AND "providerPaymentId"=${missedPaymentId}`);
    assert.equal(Number(workerPayments[0]?.count ?? 0), 1);
  } finally {
    if (tenantId) {
      await restoreTestTrial(tenantId);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."PaymentReceipt" WHERE "tenantId"=${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingPayment" WHERE "tenantId"=${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionInvoice" WHERE "tenantId"=${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionChangeRequest" WHERE "tenantId"=${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."ProviderSubscription" WHERE "tenantId"=${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."CheckoutSession" WHERE "tenantId"=${tenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingAccount" WHERE "tenantId"=${tenantId}::uuid`);
    }
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPriceVersion" WHERE "id"=${priceVersionId}::uuid`);
    await prisma.saasPlan.deleteMany({ where: { id: plan.id } });
    (config as any).BILLING_PROVIDER = oldProvider; (config as any).BILLING_GST_RATE_BPS = oldRate;
  }
});
