import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { config } from "../../src/core/config";
import { prisma } from "../../src/core/prisma/client";
import { BillingWebhookService } from "../../src/modules/billing/service/billing-webhook.service";
import { ensureTestTrialPlan, TEST_TRIAL_PLAN_CODE } from "../helpers/vendor-test.utils";

const originalFetch = global.fetch;
const oldConfig = {
  billingProvider: config.BILLING_PROVIDER,
  razorpayMode: config.RAZORPAY_MODE,
  keyId: config.RAZORPAY_KEY_ID_TEST,
  keySecret: config.RAZORPAY_KEY_SECRET_TEST,
  webhookSecret: config.RAZORPAY_WEBHOOK_SECRET_TEST,
  gstRate: config.BILLING_GST_RATE_BPS
};

const WEBHOOK_SECRET = "invoice-fallback-webhook-secret";

type Scenario = {
  tenantId: string;
  subscriptionId: string;
  planId: string;
  priceVersionId: string;
  checkoutId: string;
  providerSubscriptionId: string;
  providerPaymentId: string;
  providerOrderId: string;
  providerInvoiceId: string;
  providerEventId: string;
};

function installRazorpayMock(scenario: Scenario) {
  (config as any).BILLING_PROVIDER = "razorpay";
  (config as any).RAZORPAY_MODE = "test";
  (config as any).RAZORPAY_KEY_ID_TEST = "rzp_test_webhook_invoice_fallback";
  (config as any).RAZORPAY_KEY_SECRET_TEST = "webhook-invoice-fallback-secret";
  (config as any).RAZORPAY_WEBHOOK_SECRET_TEST = WEBHOOK_SECRET;
  (config as any).BILLING_GST_RATE_BPS = 0;

  global.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes(`/v1/payments/${scenario.providerPaymentId}`)) {
      return new Response(JSON.stringify({
        id: scenario.providerPaymentId,
        status: "captured",
        captured: true,
        amount: 49900,
        currency: "INR",
        method: "upi",
        order_id: scenario.providerOrderId,
        invoice_id: scenario.providerInvoiceId,
        subscription_id: null,
        notes: { brickopsCheckoutId: scenario.checkoutId },
        created_at: Math.floor(Date.now() / 1000)
      }), { status: 200 });
    }
    if (url.includes(`/v1/invoices/${scenario.providerInvoiceId}`)) {
      return new Response(JSON.stringify({
        id: scenario.providerInvoiceId,
        status: "paid",
        amount: 49900,
        amount_paid: 49900,
        currency: "INR",
        order_id: scenario.providerOrderId,
        payment_id: scenario.providerPaymentId,
        subscription_id: scenario.providerSubscriptionId,
        notes: []
      }), { status: 200 });
    }
    throw new Error(`Unexpected Razorpay URL in invoice-fallback webhook test: ${url}`);
  }) as typeof fetch;
}

function restoreRazorpayMock() {
  global.fetch = originalFetch;
  (config as any).BILLING_PROVIDER = oldConfig.billingProvider;
  (config as any).RAZORPAY_MODE = oldConfig.razorpayMode;
  (config as any).RAZORPAY_KEY_ID_TEST = oldConfig.keyId;
  (config as any).RAZORPAY_KEY_SECRET_TEST = oldConfig.keySecret;
  (config as any).RAZORPAY_WEBHOOK_SECRET_TEST = oldConfig.webhookSecret;
  (config as any).BILLING_GST_RATE_BPS = oldConfig.gstRate;
}

async function createScenario(): Promise<Scenario> {
  await ensureTestTrialPlan();
  const trialPlan = await prisma.saasPlan.findUniqueOrThrow({ where: { code: TEST_TRIAL_PLAN_CODE } });
  const tenantId = randomUUID();
  const subscriptionId = randomUUID();
  const planId = randomUUID();
  const priceVersionId = randomUUID();
  const checkoutId = randomUUID();
  const suffix = checkoutId.replace(/-/g, "").slice(0, 14);
  const providerSubscriptionId = `sub_test_${suffix}`;
  const providerPaymentId = `pay_test_${suffix}`;
  const providerOrderId = `order_test_${suffix}`;
  const providerInvoiceId = `inv_test_${suffix}`;
  const providerEventId = `evt_test_${suffix}`;
  const now = new Date();

  await prisma.tenant.create({ data: { id: tenantId, businessName: `Webhook Invoice Fallback ${Date.now()}` } });
  await prisma.tenantSubscription.create({
    data: {
      id: subscriptionId,
      tenantId,
      planId: trialPlan.id,
      status: "TRIAL",
      trialStartedAt: now,
      trialEndsAt: new Date(now.getTime() + trialPlan.trialDays * 24 * 60 * 60 * 1000)
    }
  });
  await prisma.saasPlan.create({
    data: {
      id: planId,
      code: `WEBHOOK_INVOICE_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      name: "Webhook Invoice Starter",
      billingCycle: "MONTHLY",
      price: 499,
      currency: "INR",
      trialDays: 0,
      maxPlants: 1,
      features: {},
      status: "ACTIVE",
      isPublic: true,
      sortOrder: 991
    }
  });
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."SaasPriceVersion" (
      "id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault", "provider", "providerPlanId", "validFrom", "createdAt"
    ) VALUES (
      ${priceVersionId}::uuid, ${planId}::uuid, 1, 'MONTHLY'::public."SaasBillingCycle", 499, 'INR', 'EXCLUSIVE', true,
      'razorpay', 'plan_test_webhook_invoice', CURRENT_TIMESTAMP - INTERVAL '1 minute', CURRENT_TIMESTAMP
    )
  `);
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."BillingAccount" ("id", "tenantId", "billingName", "billingEmail", "billingMobile", "country", "createdAt", "updatedAt")
    VALUES (${randomUUID()}::uuid, ${tenantId}::uuid, 'Webhook Invoice Bricks', 'webhook-invoice@example.com', '9999999999', 'IN', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `);
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."CheckoutSession" (
      "id", "tenantId", "subscriptionId", "requestedPlanId", "priceVersionId", "billingCycle", "currency", "subtotal",
      "discountAmount", "taxableAmount", "taxAmount", "totalDue", "status", "provider", "providerSubscriptionId",
      "idempotencyKey", "expiresAt", "createdAt", "updatedAt"
    ) VALUES (
      ${checkoutId}::uuid, ${tenantId}::uuid, ${subscriptionId}::uuid, ${planId}::uuid, ${priceVersionId}::uuid,
      'MONTHLY'::public."SaasBillingCycle", 'INR', 499, 0, 499, 0, 499, 'AUTHORIZATION_PENDING', 'razorpay', ${providerSubscriptionId},
      ${`webhook-invoice-${checkoutId}`}, CURRENT_TIMESTAMP + INTERVAL '30 minutes', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
  `);

  return {
    tenantId,
    subscriptionId,
    planId,
    priceVersionId,
    checkoutId,
    providerSubscriptionId,
    providerPaymentId,
    providerOrderId,
    providerInvoiceId,
    providerEventId
  };
}

async function cleanupScenario(scenario: Scenario) {
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."PaymentWebhookEvent" WHERE "provider"='razorpay' AND "providerEventId"=${scenario.providerEventId}`);
  await prisma.subscriptionEvent.deleteMany({ where: { tenantId: scenario.tenantId } });
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."PaymentReceipt" WHERE "tenantId"=${scenario.tenantId}::uuid`);
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingPayment" WHERE "tenantId"=${scenario.tenantId}::uuid`);
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionInvoice" WHERE "tenantId"=${scenario.tenantId}::uuid`);
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."ProviderSubscription" WHERE "tenantId"=${scenario.tenantId}::uuid`);
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."CheckoutSession" WHERE "tenantId"=${scenario.tenantId}::uuid`);
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingAccount" WHERE "tenantId"=${scenario.tenantId}::uuid`);
  await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPriceVersion" WHERE "id"=${scenario.priceVersionId}::uuid`);
  await prisma.tenantSubscription.deleteMany({ where: { tenantId: scenario.tenantId } });
  await prisma.tenant.deleteMany({ where: { id: scenario.tenantId } });
  await prisma.saasPlan.deleteMany({ where: { id: scenario.planId } });
}

test("P2A-03 webhook automatically completes initial checkout via paid invoice when payment.subscription_id is null", async () => {
  const scenario = await createScenario();
  installRazorpayMock(scenario);
  try {
    const createdAt = Math.floor(Date.now() / 1000);
    const payload = {
      id: scenario.providerEventId,
      event: "subscription.charged",
      created_at: createdAt,
      payload: {
        subscription: {
          entity: {
            id: scenario.providerSubscriptionId,
            status: "active",
            plan_id: "plan_test_webhook_invoice",
            current_start: createdAt,
            current_end: createdAt + 30 * 24 * 60 * 60
          }
        },
        payment: {
          entity: {
            id: scenario.providerPaymentId,
            status: "captured",
            captured: true,
            amount: 49900,
            currency: "INR",
            order_id: scenario.providerOrderId,
            invoice_id: scenario.providerInvoiceId,
            subscription_id: null
          }
        }
      }
    };
    const rawBody = Buffer.from(JSON.stringify(payload));
    const signature = createHmac("sha256", WEBHOOK_SECRET).update(rawBody).digest("hex");
    const service = new BillingWebhookService();

    const first = await service.handleRazorpay(rawBody, signature, scenario.providerEventId) as any;
    assert.equal(first.accepted, true);
    assert.equal(first.duplicate, false);
    assert.equal(first.outcome?.kind, "CHECKOUT_RECONCILED");

    const checkout = await prisma.$queryRaw<Array<{ status: string; providerPaymentId: string | null }>>(Prisma.sql`
      SELECT "status", "providerPaymentId" FROM billing."CheckoutSession" WHERE "id"=${scenario.checkoutId}::uuid
    `);
    assert.equal(checkout[0]?.status, "COMPLETED");
    assert.equal(checkout[0]?.providerPaymentId, scenario.providerPaymentId);

    const subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: scenario.tenantId }, include: { plan: true } });
    assert.equal(subscription.status, "ACTIVE");
    assert.equal(subscription.planId, scenario.planId);

    const counts = await prisma.$queryRaw<Array<{ payments: bigint; invoices: bigint; receipts: bigint; paymentEvents: bigint }>>(Prisma.sql`
      SELECT
        (SELECT COUNT(*)::bigint FROM billing."BillingPayment" WHERE "tenantId"=${scenario.tenantId}::uuid AND "providerPaymentId"=${scenario.providerPaymentId}) AS "payments",
        (SELECT COUNT(*)::bigint FROM billing."SubscriptionInvoice" WHERE "tenantId"=${scenario.tenantId}::uuid) AS "invoices",
        (SELECT COUNT(*)::bigint FROM billing."PaymentReceipt" WHERE "tenantId"=${scenario.tenantId}::uuid AND "providerPaymentId"=${scenario.providerPaymentId}) AS "receipts",
        (SELECT COUNT(*)::bigint FROM public."SubscriptionEvent" WHERE "tenantId"=${scenario.tenantId}::uuid AND "idempotencyKey"=${`billing-payment-razorpay-${scenario.providerPaymentId}`}) AS "paymentEvents"
    `);
    assert.equal(Number(counts[0]?.payments), 1);
    assert.equal(Number(counts[0]?.invoices), 1);
    assert.equal(Number(counts[0]?.receipts), 1);
    assert.equal(Number(counts[0]?.paymentEvents), 1);

    const duplicate = await service.handleRazorpay(rawBody, signature, scenario.providerEventId) as any;
    assert.equal(duplicate.accepted, true);
    assert.equal(duplicate.duplicate, true);

    const afterDuplicate = await prisma.$queryRaw<Array<{ payments: bigint; invoices: bigint; receipts: bigint }>>(Prisma.sql`
      SELECT
        (SELECT COUNT(*)::bigint FROM billing."BillingPayment" WHERE "tenantId"=${scenario.tenantId}::uuid AND "providerPaymentId"=${scenario.providerPaymentId}) AS "payments",
        (SELECT COUNT(*)::bigint FROM billing."SubscriptionInvoice" WHERE "tenantId"=${scenario.tenantId}::uuid) AS "invoices",
        (SELECT COUNT(*)::bigint FROM billing."PaymentReceipt" WHERE "tenantId"=${scenario.tenantId}::uuid AND "providerPaymentId"=${scenario.providerPaymentId}) AS "receipts"
    `);
    assert.equal(Number(afterDuplicate[0]?.payments), 1);
    assert.equal(Number(afterDuplicate[0]?.invoices), 1);
    assert.equal(Number(afterDuplicate[0]?.receipts), 1);
  } finally {
    restoreRazorpayMock();
    await cleanupScenario(scenario);
  }
});
