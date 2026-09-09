import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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

function installRazorpayMock() {
  (config as any).BILLING_PROVIDER = "razorpay";
  (config as any).RAZORPAY_MODE = "test";
  (config as any).RAZORPAY_KEY_ID_TEST = "rzp_test_invoice_backed";
  (config as any).RAZORPAY_KEY_SECRET_TEST = "invoice-backed-secret";
  (config as any).RAZORPAY_WEBHOOK_SECRET_TEST = "invoice-backed-webhook";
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
  await prisma.tenant.create({ data: { id: tenantId, businessName: `Invoice Backed Tenant ${Date.now()}` } });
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
      code: `INVOICE_BACKED_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      name: "Invoice Backed Starter",
      billingCycle: "MONTHLY",
      price: 499,
      currency: "INR",
      trialDays: 0,
      maxPlants: 1,
      features: {},
      status: "ACTIVE",
      isPublic: true,
      sortOrder: 990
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
      'razorpay', 'plan_test_invoice_backed', CURRENT_TIMESTAMP - INTERVAL '1 minute', CURRENT_TIMESTAMP
    )
  `);
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."BillingAccount" ("id", "tenantId", "billingName", "billingEmail", "billingMobile", "country", "createdAt", "updatedAt")
    VALUES (${randomUUID()}::uuid, ${tenantId}::uuid, 'Invoice Backed Bricks', 'invoice-backed@example.com', '9999999999', 'IN', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `);
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."CheckoutSession" (
      "id", "tenantId", "subscriptionId", "requestedPlanId", "priceVersionId", "billingCycle", "currency", "subtotal",
      "discountAmount", "taxableAmount", "taxAmount", "totalDue", "status", "provider", "providerSubscriptionId", "providerPaymentId",
      "idempotencyKey", "expiresAt", "createdAt", "updatedAt"
    ) VALUES (
      ${checkoutId}::uuid, ${tenantId}::uuid, ${subscription.id}::uuid, ${plan.id}::uuid, ${priceVersionId}::uuid, 'MONTHLY'::public."SaasBillingCycle",
      'INR', 499, 0, 499, 0, 499, 'AUTHORIZATION_PENDING', 'razorpay', ${providerSubscriptionId}, ${providerPaymentId},
      ${`invoice-backed-${checkoutId}`}, CURRENT_TIMESTAMP + INTERVAL '30 minutes', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
  `);

  paymentSnapshots.set(providerPaymentId, {
    id: providerPaymentId,
    status: "captured",
    captured: true,
    amount: overrides.paymentAmountMinor ?? 49900,
    currency: overrides.paymentCurrency ?? "INR",
    order_id: overrides.paymentOrderId ?? providerOrderId,
    invoice_id: providerInvoiceId,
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

  return { tenantId, subscriptionId: subscription.id, plan, priceVersionId, checkoutId, providerSubscriptionId, providerPaymentId, providerOrderId, providerInvoiceId };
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

test("P2A-03 invoice-backed reconciliation: normal subscription_id flow still works", async () => {
  installRazorpayMock();
  const scenario = await createScenario();
  const payment = paymentSnapshots.get(scenario.providerPaymentId)!;
  payment.subscription_id = scenario.providerSubscriptionId;
  payment.invoice_id = null;
  try {
    const result = await new BillingService().reconcileCheckoutPayment(scenario.providerSubscriptionId, scenario.providerPaymentId);
    assert.equal(result?.checkout.status, "COMPLETED");
    assert.equal(result?.subscription.status, "ACTIVE");
    const counts = await documentCounts(scenario.tenantId, scenario.providerPaymentId);
    assert.equal(Number(counts.payments), 1);
    assert.equal(Number(counts.invoices), 1);
    assert.equal(Number(counts.receipts), 1);
  } finally {
    await cleanupScenario(scenario);
    restoreRazorpayMock();
  }
});

test("P2A-03 invoice-backed reconciliation: null payment subscription with matching paid invoice works idempotently", async () => {
  installRazorpayMock();
  const scenario = await createScenario();
  try {
    const service = new BillingService();
    const input = {
      checkoutId: scenario.checkoutId,
      providerPaymentId: scenario.providerPaymentId,
      providerOrderId: scenario.providerOrderId,
      providerInvoiceId: scenario.providerInvoiceId,
      providerSubscriptionId: scenario.providerSubscriptionId,
      expectedPlanCode: scenario.plan.code,
      expectedBillingCycle: "MONTHLY" as const,
      expectedAmountMinor: 49900,
      expectedCurrency: "INR"
    };
    const first = await service.reconcileCheckoutPaymentWithInvoice(input);
    const second = await service.reconcileCheckoutPaymentWithInvoice(input);
    assert.equal(first.checkout.status, "COMPLETED");
    assert.equal(second.checkout.status, "COMPLETED");
    const subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: scenario.tenantId }, include: { plan: true } });
    assert.equal(subscription.status, "ACTIVE");
    assert.equal(subscription.plan.code, scenario.plan.code);
    const counts = await documentCounts(scenario.tenantId, scenario.providerPaymentId);
    assert.equal(Number(counts.payments), 1);
    assert.equal(Number(counts.invoices), 1);
    assert.equal(Number(counts.receipts), 1);
    assert.equal(Number(counts.events), 1);
  } finally {
    await cleanupScenario(scenario);
    restoreRazorpayMock();
  }
});

test("P2A-03 invoice-backed reconciliation: wrong invoice subscription rejects", async () => {
  installRazorpayMock();
  const scenario = await createScenario({ invoiceSubscriptionId: "sub_wrong_reference" });
  try {
    await assert.rejects(
      () => new BillingService().reconcileCheckoutPaymentWithInvoice({
        checkoutId: scenario.checkoutId,
        providerPaymentId: scenario.providerPaymentId,
        providerOrderId: scenario.providerOrderId,
        providerInvoiceId: scenario.providerInvoiceId,
        providerSubscriptionId: scenario.providerSubscriptionId,
        expectedPlanCode: scenario.plan.code,
        expectedBillingCycle: "MONTHLY",
        expectedAmountMinor: 49900,
        expectedCurrency: "INR"
      }),
      /Invoice-backed payment does not match checkout/
    );
  } finally {
    await cleanupScenario(scenario);
    restoreRazorpayMock();
  }
});

test("P2A-03 invoice-backed reconciliation: wrong payment references reject", async () => {
  for (const overrides of [
    { paymentOrderId: "order_wrong" },
    { noteCheckoutId: randomUUID() },
    { paymentAmountMinor: 49800 },
    { paymentCurrency: "USD" },
    { invoiceOrderId: "order_wrong" },
    { invoiceAmountMinor: 49800 },
    { invoiceAmountPaidMinor: 49800 },
    { invoiceCurrency: "USD" }
  ]) {
    installRazorpayMock();
    const scenario = await createScenario(overrides);
    try {
      await assert.rejects(
        () => new BillingService().reconcileCheckoutPaymentWithInvoice({
          checkoutId: scenario.checkoutId,
          providerPaymentId: scenario.providerPaymentId,
          providerOrderId: scenario.providerOrderId,
          providerInvoiceId: scenario.providerInvoiceId,
          providerSubscriptionId: scenario.providerSubscriptionId,
          expectedPlanCode: scenario.plan.code,
          expectedBillingCycle: "MONTHLY",
          expectedAmountMinor: 49900,
          expectedCurrency: "INR"
        }),
        /payment does not match checkout|invoice does not safely prove checkout payment/i
      );
      const counts = await documentCounts(scenario.tenantId, scenario.providerPaymentId);
      assert.equal(Number(counts.payments), 0);
    } finally {
      await cleanupScenario(scenario);
      restoreRazorpayMock();
    }
  }
});

test("P2A-03 invoice-backed reconciliation: present but wrong payment subscription rejects without fallback", async () => {
  installRazorpayMock();
  const scenario = await createScenario({ paymentSubscriptionId: "sub_wrong_reference" });
  try {
    await assert.rejects(
      () => new BillingService().reconcileCheckoutPaymentWithInvoice({
        checkoutId: scenario.checkoutId,
        providerPaymentId: scenario.providerPaymentId,
        providerOrderId: scenario.providerOrderId,
        providerInvoiceId: scenario.providerInvoiceId,
        providerSubscriptionId: scenario.providerSubscriptionId,
        expectedPlanCode: scenario.plan.code,
        expectedBillingCycle: "MONTHLY",
        expectedAmountMinor: 49900,
        expectedCurrency: "INR"
      }),
      /Provider payment does not match checkout/
    );
  } finally {
    await cleanupScenario(scenario);
    restoreRazorpayMock();
  }
});
