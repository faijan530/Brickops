import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { config } from "../../src/core/config";
import { prisma } from "../../src/core/prisma/client";
import { BillingService } from "../../src/modules/billing/service/billing.service";
import { ensureTestTrialPlan, TEST_TRIAL_PLAN_CODE } from "../helpers/vendor-test.utils";

type ScenarioOverrides = {
  paymentSubscriptionId?: string | null;
  invoiceSubscriptionId?: string | null;
  paymentOrderId?: string;
  invoiceOrderId?: string;
  noteCheckoutId?: string;
  paymentAmountMinor?: number;
  invoiceAmountMinor?: number;
  invoiceAmountPaidMinor?: number;
  paymentCurrency?: string;
  invoiceCurrency?: string;
  missingInvoiceId?: boolean;
};

const originalFetch = global.fetch;
const paymentSnapshots = new Map<string, Record<string, unknown>>();
const invoiceSnapshots = new Map<string, Record<string, unknown>>();
const oldConfig = {
  billingProvider: config.BILLING_PROVIDER,
  razorpayMode: config.RAZORPAY_MODE,
  keyId: config.RAZORPAY_KEY_ID_TEST,
  keySecret: config.RAZORPAY_KEY_SECRET_TEST,
  webhookSecret: config.RAZORPAY_WEBHOOK_SECRET_TEST,
  gstRate: config.BILLING_GST_RATE_BPS
};

const TEST_KEY_SECRET = "browser-callback-test-secret";

function installRazorpayMock() {
  (config as any).BILLING_PROVIDER = "razorpay";
  (config as any).RAZORPAY_MODE = "test";
  (config as any).RAZORPAY_KEY_ID_TEST = "rzp_test_browser_callback";
  (config as any).RAZORPAY_KEY_SECRET_TEST = TEST_KEY_SECRET;
  (config as any).RAZORPAY_WEBHOOK_SECRET_TEST = "browser-callback-webhook";
  (config as any).BILLING_GST_RATE_BPS = 0;
  global.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const payment = url.match(/\/v1\/payments\/([^/?]+)/)?.[1];
    if (payment) return new Response(JSON.stringify(paymentSnapshots.get(decodeURIComponent(payment)) ?? {}), { status: paymentSnapshots.has(decodeURIComponent(payment)) ? 200 : 404 });
    const invoice = url.match(/\/v1\/invoices\/([^/?]+)/)?.[1];
    if (invoice) return new Response(JSON.stringify(invoiceSnapshots.get(decodeURIComponent(invoice)) ?? {}), { status: invoiceSnapshots.has(decodeURIComponent(invoice)) ? 200 : 404 });
    throw new Error(`Unexpected Razorpay URL in test: ${url}`);
  }) as typeof fetch;
}

function restoreRazorpayMock() {
  global.fetch = originalFetch;
  paymentSnapshots.clear();
  invoiceSnapshots.clear();
  (config as any).BILLING_PROVIDER = oldConfig.billingProvider;
  (config as any).RAZORPAY_MODE = oldConfig.razorpayMode;
  (config as any).RAZORPAY_KEY_ID_TEST = oldConfig.keyId;
  (config as any).RAZORPAY_KEY_SECRET_TEST = oldConfig.keySecret;
  (config as any).RAZORPAY_WEBHOOK_SECRET_TEST = oldConfig.webhookSecret;
  (config as any).BILLING_GST_RATE_BPS = oldConfig.gstRate;
}

async function createScenario(overrides: ScenarioOverrides = {}) {
  await ensureTestTrialPlan();
  const trialPlan = await prisma.saasPlan.findUniqueOrThrow({ where: { code: TEST_TRIAL_PLAN_CODE } });
  const tenantId = randomUUID();
  const subscriptionId = randomUUID();
  const now = new Date();
  await prisma.tenant.create({ data: { id: tenantId, businessName: `Browser Callback Tenant ${Date.now()}` } });
  const subscription = await prisma.tenantSubscription.create({
    data: {
      id: subscriptionId,
      tenantId,
      planId: trialPlan.id,
      status: "TRIAL",
      trialStartedAt: now,
      trialEndsAt: new Date(now.getTime() + trialPlan.trialDays * 24 * 60 * 60 * 1000)
    }
  });
  const plan = await prisma.saasPlan.create({
    data: {
      code: `BROWSER_CALLBACK_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      name: "Browser Callback Starter",
      billingCycle: "MONTHLY",
      price: 499,
      currency: "INR",
      trialDays: 0,
      maxPlants: 1,
      features: {},
      status: "ACTIVE",
      isPublic: true,
      sortOrder: 992
    }
  });
  const checkoutId = randomUUID();
  const priceVersionId = randomUUID();
  const providerSubscriptionId = `sub_test_${checkoutId.replace(/-/g, "").slice(0, 14)}`;
  const providerPaymentId = `pay_test_${checkoutId.replace(/-/g, "").slice(0, 14)}`;
  const providerOrderId = `order_test_${checkoutId.replace(/-/g, "").slice(0, 12)}`;
  const providerInvoiceId = `inv_test_${checkoutId.replace(/-/g, "").slice(0, 14)}`;

  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."SaasPriceVersion" (
      "id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault", "provider", "providerPlanId", "validFrom", "createdAt"
    ) VALUES (
      ${priceVersionId}::uuid, ${plan.id}::uuid, 1, 'MONTHLY'::public."SaasBillingCycle", 499, 'INR', 'EXCLUSIVE', true,
      'razorpay', 'plan_test_browser_callback', CURRENT_TIMESTAMP - INTERVAL '1 minute', CURRENT_TIMESTAMP
    )
  `);
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."BillingAccount" ("id", "tenantId", "billingName", "billingEmail", "billingMobile", "country", "createdAt", "updatedAt")
    VALUES (${randomUUID()}::uuid, ${tenantId}::uuid, 'Browser Callback Bricks', 'browser-callback@example.com', '9999999999', 'IN', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `);
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."CheckoutSession" (
      "id", "tenantId", "subscriptionId", "requestedPlanId", "priceVersionId", "billingCycle", "currency", "subtotal",
      "discountAmount", "taxableAmount", "taxAmount", "totalDue", "status", "provider", "providerSubscriptionId",
      "idempotencyKey", "expiresAt", "createdAt", "updatedAt"
    ) VALUES (
      ${checkoutId}::uuid, ${tenantId}::uuid, ${subscription.id}::uuid, ${plan.id}::uuid, ${priceVersionId}::uuid, 'MONTHLY'::public."SaasBillingCycle",
      'INR', 499, 0, 499, 0, 499, 'AUTHORIZATION_PENDING', 'razorpay', ${providerSubscriptionId},
      ${`browser-callback-${checkoutId}`}, CURRENT_TIMESTAMP + INTERVAL '30 minutes', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
  `);

  paymentSnapshots.set(providerPaymentId, {
    id: providerPaymentId,
    status: "captured",
    captured: true,
    amount: overrides.paymentAmountMinor ?? 49900,
    currency: overrides.paymentCurrency ?? "INR",
    order_id: overrides.paymentOrderId ?? providerOrderId,
    invoice_id: overrides.missingInvoiceId ? null : providerInvoiceId,
    subscription_id: overrides.paymentSubscriptionId ?? null,
    method: "upi",
    notes: { brickopsCheckoutId: overrides.noteCheckoutId ?? checkoutId },
    created_at: Math.floor(Date.now() / 1000)
  });
  invoiceSnapshots.set(providerInvoiceId, {
    id: providerInvoiceId,
    status: "paid",
    amount: overrides.invoiceAmountMinor ?? 49900,
    amount_paid: overrides.invoiceAmountPaidMinor ?? 49900,
    currency: overrides.invoiceCurrency ?? "INR",
    order_id: overrides.invoiceOrderId ?? providerOrderId,
    payment_id: providerPaymentId,
    subscription_id: overrides.invoiceSubscriptionId === undefined ? providerSubscriptionId : overrides.invoiceSubscriptionId,
    notes: []
  });

  const signature = createHmac("sha256", TEST_KEY_SECRET)
    .update(`${providerPaymentId}|${providerSubscriptionId}`)
    .digest("hex");

  return {
    tenantId,
    subscriptionId: subscription.id,
    plan,
    priceVersionId,
    checkoutId,
    providerSubscriptionId,
    providerPaymentId,
    providerOrderId,
    providerInvoiceId,
    signature
  };
}

async function cleanupScenario(scenario: Awaited<ReturnType<typeof createScenario>>) {
  await ensureTestTrialPlan();
  const trialPlan = await prisma.saasPlan.findUnique({ where: { code: TEST_TRIAL_PLAN_CODE } });
  if (trialPlan) {
    const now = new Date();
    await prisma.tenantSubscription.updateMany({
      where: { tenantId: scenario.tenantId },
      data: {
        planId: trialPlan.id,
        status: "TRIAL",
        trialStartedAt: now,
        trialEndsAt: new Date(now.getTime() + trialPlan.trialDays * 24 * 60 * 60 * 1000),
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
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."PaymentReceipt" WHERE "tenantId"=${scenario.tenantId}::uuid`);
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingPayment" WHERE "tenantId"=${scenario.tenantId}::uuid`);
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionInvoice" WHERE "tenantId"=${scenario.tenantId}::uuid`);
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."ProviderSubscription" WHERE "tenantId"=${scenario.tenantId}::uuid`);
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."CheckoutSession" WHERE "tenantId"=${scenario.tenantId}::uuid`);
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingAccount" WHERE "tenantId"=${scenario.tenantId}::uuid`);
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPriceVersion" WHERE "id"=${scenario.priceVersionId}::uuid`);
  await prisma.saasPlan.deleteMany({ where: { id: scenario.plan.id } });
  await prisma.subscriptionEvent.deleteMany({ where: { tenantId: scenario.tenantId } });
  await prisma.tenantSubscription.deleteMany({ where: { tenantId: scenario.tenantId } });
  await prisma.tenant.deleteMany({ where: { id: scenario.tenantId } });
}

async function documentCounts(tenantId: string, providerPaymentId: string) {
  const rows = await prisma.$queryRaw<Array<{ payments: bigint; invoices: bigint; receipts: bigint; events: bigint }>>(Prisma.sql`
    SELECT
      (SELECT COUNT(*)::bigint FROM billing."BillingPayment" WHERE "tenantId"=${tenantId}::uuid AND "providerPaymentId"=${providerPaymentId}) AS "payments",
      (SELECT COUNT(*)::bigint FROM billing."SubscriptionInvoice" WHERE "tenantId"=${tenantId}::uuid) AS "invoices",
      (SELECT COUNT(*)::bigint FROM billing."PaymentReceipt" WHERE "tenantId"=${tenantId}::uuid AND "providerPaymentId"=${providerPaymentId}) AS "receipts",
      (SELECT COUNT(*)::bigint FROM public."SubscriptionEvent" WHERE "tenantId"=${tenantId}::uuid AND "idempotencyKey"=${`billing-payment-razorpay-${providerPaymentId}`}) AS "events"
  `);
  return rows[0];
}

test("P2A-03 browser callback: null payment.subscription_id safely falls back to verified paid invoice", async () => {
  installRazorpayMock();
  const scenario = await createScenario();
  try {
    const service = new BillingService();
    const result = await service.confirmCheckout(scenario.tenantId, scenario.checkoutId, {
      providerSubscriptionId: scenario.providerSubscriptionId,
      providerPaymentId: scenario.providerPaymentId,
      providerSignature: scenario.signature
    });

    assert.equal(result.checkout.status, "COMPLETED");
    assert.equal(result.subscription.status, "ACTIVE");
    assert.equal(result.subscription.planCode, scenario.plan.code);

    const subscription = await prisma.tenantSubscription.findUniqueOrThrow({
      where: { tenantId: scenario.tenantId },
      include: { plan: true }
    });
    assert.equal(subscription.status, "ACTIVE");
    assert.equal(subscription.plan.code, scenario.plan.code);

    const paymentRow = await prisma.$queryRaw<Array<{ providerSubscriptionId: string | null; providerPaymentId: string | null }>>(Prisma.sql`
      SELECT "providerSubscriptionId", "providerPaymentId" FROM billing."BillingPayment" WHERE "tenantId"=${scenario.tenantId}::uuid LIMIT 1
    `);
    assert.equal(paymentRow[0]?.providerSubscriptionId, scenario.providerSubscriptionId);
    assert.equal(paymentRow[0]?.providerPaymentId, scenario.providerPaymentId);

    const invoiceRow = await prisma.$queryRaw<Array<{ providerInvoiceId: string | null }>>(Prisma.sql`
      SELECT "providerInvoiceId" FROM billing."SubscriptionInvoice" WHERE "tenantId"=${scenario.tenantId}::uuid LIMIT 1
    `);
    assert.equal(invoiceRow[0]?.providerInvoiceId, scenario.providerInvoiceId);

    const counts = await documentCounts(scenario.tenantId, scenario.providerPaymentId);
    assert.equal(Number(counts.payments), 1);
    assert.equal(Number(counts.invoices), 1);
    assert.equal(Number(counts.receipts), 1);
    assert.equal(Number(counts.events), 1);

    // Idempotency: duplicate browser callback returns completed checkout without duplicate records
    const duplicateResult = await service.confirmCheckout(scenario.tenantId, scenario.checkoutId, {
      providerSubscriptionId: scenario.providerSubscriptionId,
      providerPaymentId: scenario.providerPaymentId,
      providerSignature: scenario.signature
    });
    assert.equal(duplicateResult.checkout.status, "COMPLETED");
    const countsAfter = await documentCounts(scenario.tenantId, scenario.providerPaymentId);
    assert.equal(Number(countsAfter.payments), 1);
    assert.equal(Number(countsAfter.invoices), 1);
    assert.equal(Number(countsAfter.receipts), 1);
    assert.equal(Number(countsAfter.events), 1);
  } finally {
    await cleanupScenario(scenario);
    restoreRazorpayMock();
  }
});

test("P2A-03 browser callback: present but wrong payment.subscription_id rejects without fallback", async () => {
  installRazorpayMock();
  const scenario = await createScenario({ paymentSubscriptionId: "sub_wrong_reference" });
  try {
    await assert.rejects(
      () => new BillingService().confirmCheckout(scenario.tenantId, scenario.checkoutId, {
        providerSubscriptionId: scenario.providerSubscriptionId,
        providerPaymentId: scenario.providerPaymentId,
        providerSignature: scenario.signature
      }),
      /Provider payment does not match checkout/
    );
    const counts = await documentCounts(scenario.tenantId, scenario.providerPaymentId);
    assert.equal(Number(counts.payments), 0);
  } finally {
    await cleanupScenario(scenario);
    restoreRazorpayMock();
  }
});

test("P2A-03 browser callback: null payment subscription with wrong invoice subscription rejects", async () => {
  installRazorpayMock();
  const scenario = await createScenario({ invoiceSubscriptionId: "sub_wrong_invoice_ref" });
  try {
    await assert.rejects(
      () => new BillingService().confirmCheckout(scenario.tenantId, scenario.checkoutId, {
        providerSubscriptionId: scenario.providerSubscriptionId,
        providerPaymentId: scenario.providerPaymentId,
        providerSignature: scenario.signature
      }),
      /Provider invoice does not safely prove checkout payment/
    );
    const counts = await documentCounts(scenario.tenantId, scenario.providerPaymentId);
    assert.equal(Number(counts.payments), 0);
  } finally {
    await cleanupScenario(scenario);
    restoreRazorpayMock();
  }
});

test("P2A-03 browser callback: wrong checkout note rejects", async () => {
  installRazorpayMock();
  const scenario = await createScenario({ noteCheckoutId: randomUUID() });
  try {
    await assert.rejects(
      () => new BillingService().confirmCheckout(scenario.tenantId, scenario.checkoutId, {
        providerSubscriptionId: scenario.providerSubscriptionId,
        providerPaymentId: scenario.providerPaymentId,
        providerSignature: scenario.signature
      }),
      /Provider invoice does not safely prove checkout payment/
    );
    const counts = await documentCounts(scenario.tenantId, scenario.providerPaymentId);
    assert.equal(Number(counts.payments), 0);
  } finally {
    await cleanupScenario(scenario);
    restoreRazorpayMock();
  }
});

test("P2A-03 browser callback: wrong amount or currency rejects", async () => {
  for (const overrides of [
    { paymentAmountMinor: 49800 },
    { paymentCurrency: "USD" },
    { invoiceAmountMinor: 49800 },
    { invoiceAmountPaidMinor: 49800 },
    { invoiceCurrency: "USD" }
  ]) {
    installRazorpayMock();
    const scenario = await createScenario(overrides);
    try {
      await assert.rejects(
        () => new BillingService().confirmCheckout(scenario.tenantId, scenario.checkoutId, {
          providerSubscriptionId: scenario.providerSubscriptionId,
          providerPaymentId: scenario.providerPaymentId,
          providerSignature: scenario.signature
        }),
        /Provider invoice does not safely prove checkout payment/
      );
      const counts = await documentCounts(scenario.tenantId, scenario.providerPaymentId);
      assert.equal(Number(counts.payments), 0);
    } finally {
      await cleanupScenario(scenario);
      restoreRazorpayMock();
    }
  }
});

test("P2A-03 browser callback: missing invoice id rejects safely", async () => {
  installRazorpayMock();
  const scenario = await createScenario({ missingInvoiceId: true });
  try {
    await assert.rejects(
      () => new BillingService().confirmCheckout(scenario.tenantId, scenario.checkoutId, {
        providerSubscriptionId: scenario.providerSubscriptionId,
        providerPaymentId: scenario.providerPaymentId,
        providerSignature: scenario.signature
      }),
      /Payment is missing invoice reference for fallback reconciliation/
    );
    const counts = await documentCounts(scenario.tenantId, scenario.providerPaymentId);
    assert.equal(Number(counts.payments), 0);
  } finally {
    await cleanupScenario(scenario);
    restoreRazorpayMock();
  }
});
