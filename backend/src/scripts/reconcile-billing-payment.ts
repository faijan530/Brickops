import { Prisma } from "@prisma/client";
import { prisma } from "../core/prisma/client";
import { getBillingProvider } from "../modules/billing/provider/billing-provider.factory";
import { BillingService } from "../modules/billing/service/billing.service";
import type { ProviderInvoiceSnapshot, ProviderPaymentSnapshot } from "../modules/billing/provider/payment-provider";

type Args = {
  paymentId?: string;
  checkoutId?: string;
  expectedPlan?: string;
  expectedAmount?: number;
  expectedCurrency: string;
  expectedOrderId?: string;
  expectedInvoiceId?: string;
  apply: boolean;
};

type CheckoutPreviewRow = {
  id: string;
  tenantId: string;
  subscriptionId: string;
  requestedPlanId: string;
  priceVersionId: string;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
  currency: string;
  totalDue: Prisma.Decimal;
  status: string;
  provider: string | null;
  providerSubscriptionId: string | null;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  createdAt: Date;
  expiresAt: Date;
  completedAt: Date | null;
  requestedPlanCode: string;
  currentPlanCode: string;
  currentSubscriptionStatus: string;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RAZORPAY_PAYMENT_RE = /^pay_[A-Za-z0-9]+$/;
const RAZORPAY_ORDER_RE = /^order_[A-Za-z0-9]+$/;
const RAZORPAY_INVOICE_RE = /^inv_[A-Za-z0-9]+$/;

function usage() {
  console.log(
    "Usage: npm run billing:reconcile-payment -- " +
      "--payment=<pay_...> --checkout=<uuid> --expected-plan=<PLAN_CODE> --expected-amount=<amount> " +
      "--expected-order=<order_...> [--expected-invoice=<inv_...>] [--expected-currency=INR] [--apply]"
  );
  console.log("Dry-run is the default. --apply is required before any BrickOps billing state is changed.");
}

function parseArgs(argv: string[]): Args {
  const args: Args = { apply: false, expectedCurrency: "INR" };
  for (const token of argv) {
    if (token === "--apply") args.apply = true;
    else if (token.startsWith("--payment=")) args.paymentId = token.slice("--payment=".length).trim();
    else if (token.startsWith("--checkout=")) args.checkoutId = token.slice("--checkout=".length).trim();
    else if (token.startsWith("--expected-plan=")) args.expectedPlan = token.slice("--expected-plan=".length).trim().toUpperCase();
    else if (token.startsWith("--expected-amount=")) {
      const raw = token.slice("--expected-amount=".length).trim();
      const value = Number(raw);
      if (!raw || !Number.isFinite(value) || value <= 0) throw new Error("--expected-amount must be a positive number");
      args.expectedAmount = value;
    } else if (token.startsWith("--expected-currency=")) {
      args.expectedCurrency = token.slice("--expected-currency=".length).trim().toUpperCase();
    } else if (token.startsWith("--expected-order=")) {
      args.expectedOrderId = token.slice("--expected-order=".length).trim();
    } else if (token.startsWith("--expected-invoice=")) {
      args.expectedInvoiceId = token.slice("--expected-invoice=".length).trim();
    } else if (token === "--help" || token === "-h") {
      usage();
      process.exit(0);
    } else if (token.startsWith("--")) {
      throw new Error(`Unknown option: ${token}`);
    }
  }

  if (!args.paymentId || !RAZORPAY_PAYMENT_RE.test(args.paymentId)) throw new Error("--payment must be a Razorpay payment id (pay_...)");
  if (!args.checkoutId || !UUID_RE.test(args.checkoutId)) throw new Error("--checkout must be a UUID");
  if (!args.expectedPlan) throw new Error("--expected-plan is required");
  if (args.expectedAmount === undefined) throw new Error("--expected-amount is required");
  if (!/^[A-Z]{3}$/.test(args.expectedCurrency)) throw new Error("--expected-currency must be a 3-letter currency code");
  if (!args.expectedOrderId || !RAZORPAY_ORDER_RE.test(args.expectedOrderId)) throw new Error("--expected-order must be a Razorpay order id (order_...)");
  if (args.expectedInvoiceId && !RAZORPAY_INVOICE_RE.test(args.expectedInvoiceId)) throw new Error("--expected-invoice must be a Razorpay invoice id (inv_...)");
  return args;
}

function toMinor(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100);
}

function paidInvoiceAmountMatches(invoice: ProviderInvoiceSnapshot | null, expectedAmountMinor: number) {
  return invoice?.amountMinor === expectedAmountMinor && invoice.amountPaidMinor === expectedAmountMinor;
}

function paymentCheckoutNoteMatches(payment: ProviderPaymentSnapshot, checkoutId: string) {
  if (!payment.notes || Array.isArray(payment.notes)) return false;
  return payment.notes.brickopsCheckoutId === checkoutId || payment.notes.brickops_checkout_id === checkoutId;
}

async function readCheckout(checkoutId: string) {
  const rows = await prisma.$queryRaw<CheckoutPreviewRow[]>(Prisma.sql`
    SELECT
      c."id",
      c."tenantId",
      c."subscriptionId",
      c."requestedPlanId",
      c."priceVersionId",
      c."billingCycle"::text AS "billingCycle",
      c."currency",
      c."totalDue",
      c."status",
      c."provider",
      c."providerSubscriptionId",
      c."providerOrderId",
      c."providerPaymentId",
      c."createdAt",
      c."expiresAt",
      c."completedAt",
      requested_plan."code" AS "requestedPlanCode",
      current_plan."code" AS "currentPlanCode",
      subscription."status"::text AS "currentSubscriptionStatus"
    FROM billing."CheckoutSession" c
    JOIN public."SaasPlan" requested_plan ON requested_plan."id" = c."requestedPlanId"
    JOIN public."TenantSubscription" subscription
      ON subscription."id" = c."subscriptionId" AND subscription."tenantId" = c."tenantId"
    JOIN public."SaasPlan" current_plan ON current_plan."id" = subscription."planId"
    WHERE c."id" = ${checkoutId}::uuid
    LIMIT 1
  `);
  return rows[0] ?? null;
}

async function localRecordCounts(provider: string, paymentId: string, orderId: string, checkoutId: string, invoiceId?: string | null) {
  const rows = await prisma.$queryRaw<Array<{ kind: string; count: number }>>(Prisma.sql`
    SELECT 'billingPaymentsByPayment' AS "kind", COUNT(*)::int AS "count"
    FROM billing."BillingPayment"
    WHERE "provider" = ${provider} AND "providerPaymentId" = ${paymentId}
    UNION ALL
    SELECT 'billingPaymentsByOrder' AS "kind", COUNT(*)::int AS "count"
    FROM billing."BillingPayment"
    WHERE "provider" = ${provider} AND "providerOrderId" = ${orderId}
    UNION ALL
    SELECT 'subscriptionInvoices' AS "kind", COUNT(*)::int AS "count"
    FROM billing."SubscriptionInvoice"
    WHERE "checkoutSessionId" = ${checkoutId}::uuid OR (${invoiceId ?? null} IS NOT NULL AND "providerInvoiceId" = ${invoiceId ?? null})
    UNION ALL
    SELECT 'paymentReceipts' AS "kind", COUNT(*)::int AS "count"
    FROM billing."PaymentReceipt"
    WHERE "provider" = ${provider} AND "providerPaymentId" = ${paymentId}
    UNION ALL
    SELECT 'subscriptionEvents' AS "kind", COUNT(*)::int AS "count"
    FROM public."SubscriptionEvent"
    WHERE "idempotencyKey" = ${`billing-payment-${provider}-${paymentId}`}
      OR "metadata"::text ILIKE ${`%${paymentId}%`}
      OR "metadata"::text ILIKE ${`%${orderId}%`}
      OR "metadata"::text ILIKE ${`%${checkoutId}%`}
  `);
  return Object.fromEntries(rows.map((row) => [row.kind, row.count])) as Record<string, number>;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const provider = getBillingProvider();
  if (provider.name !== "razorpay") {
    throw new Error(`This repair command is intentionally restricted to Razorpay; configured provider is ${provider.name}`);
  }

  const payment = await provider.fetchPayment(args.paymentId!);
  if (payment.id !== args.paymentId) throw new Error("Razorpay returned a different payment id");
  const invoice = payment.subscriptionId ? null : args.expectedInvoiceId ? await provider.fetchInvoice(args.expectedInvoiceId) : null;
  const checkout = await readCheckout(args.checkoutId!);
  if (!checkout) throw new Error("BrickOps checkout was not found");

  const expectedAmountMinor = toMinor(args.expectedAmount!);
  const checkoutAmountMinor = toMinor(Number(checkout.totalDue));
  const existing = await localRecordCounts(provider.name, payment.id, args.expectedOrderId!, checkout.id, args.expectedInvoiceId ?? payment.invoiceId);
  const noLocalDocuments = Object.values(existing).every((count) => count === 0);
  const completedLocalDocuments = checkout.status === "COMPLETED" &&
    existing.billingPaymentsByPayment === 1 &&
    existing.subscriptionInvoices === 1 &&
    existing.paymentReceipts === 1;

  const normalGuards = {
    providerMatches: checkout.provider === provider.name,
    paymentHasSubscriptionId: Boolean(payment.subscriptionId),
    subscriptionMatches: checkout.providerSubscriptionId === payment.subscriptionId,
    paymentReferenceCompatible: !checkout.providerPaymentId || checkout.providerPaymentId === payment.id,
    amountMatchesCheckout: checkoutAmountMinor === payment.amountMinor,
    amountMatchesOperatorExpectation: expectedAmountMinor === payment.amountMinor,
    currencyMatchesCheckout: checkout.currency === payment.currency,
    currencyMatchesOperatorExpectation: args.expectedCurrency === payment.currency,
    planMatchesOperatorExpectation: checkout.requestedPlanCode === args.expectedPlan,
    orderMatchesOperatorExpectation: payment.orderId === args.expectedOrderId,
    localPaymentStateConsistent: checkout.status === "COMPLETED" ? existing.billingPaymentsByPayment === 1 : existing.billingPaymentsByPayment === 0
  };

  const invoiceFallbackGuards = {
    fallbackEligibleOnlyWhenPaymentSubscriptionMissing: !payment.subscriptionId,
    expectedInvoiceProvided: Boolean(args.expectedInvoiceId),
    exactCheckoutId: checkout.id === args.checkoutId,
    providerMatches: checkout.provider === provider.name,
    checkoutRequestedPlanStarter: checkout.requestedPlanCode === args.expectedPlan,
    checkoutBillingCycleMonthly: checkout.billingCycle === "MONTHLY",
    checkoutAmountCurrencyMatchesExpected: checkoutAmountMinor === expectedAmountMinor && checkout.currency === args.expectedCurrency,
    paymentCaptured: payment.status === "captured" && payment.captured === true,
    paymentAmountCurrencyMatchesExpected: payment.amountMinor === expectedAmountMinor && payment.currency === args.expectedCurrency,
    paymentOrderMatchesExpected: payment.orderId === args.expectedOrderId,
    paymentInvoiceMatchesExpected: payment.invoiceId === args.expectedInvoiceId,
    paymentNotesCheckoutMatches: paymentCheckoutNoteMatches(payment, checkout.id),
    invoiceFetched: Boolean(invoice),
    invoicePaid: invoice?.status === "paid",
    invoicePaymentMatchesExpected: invoice?.paymentId === payment.id,
    invoiceOrderMatchesExpected: invoice?.orderId === args.expectedOrderId,
    invoiceSubscriptionMatchesCheckout: invoice?.subscriptionId === checkout.providerSubscriptionId,
    invoiceAmountCurrencyMatchesExpected: paidInvoiceAmountMatches(invoice, expectedAmountMinor) && invoice?.currency === args.expectedCurrency,
    noConflictingLocalBillingDocuments: noLocalDocuments || completedLocalDocuments,
    checkoutPaymentReferenceCompatible: !checkout.providerPaymentId || checkout.providerPaymentId === payment.id
  };

  const usingInvoiceFallback = !payment.subscriptionId;
  const guards = usingInvoiceFallback ? invoiceFallbackGuards : normalGuards;
  const guardFailures = Object.entries(guards).filter(([, passed]) => !passed).map(([name]) => name);

  console.log(JSON.stringify({
    mode: args.apply ? "APPLY_REQUESTED" : "DRY_RUN",
    reconciliationPath: usingInvoiceFallback ? "INVOICE_BACKED_FALLBACK" : "NORMAL_SUBSCRIPTION_PAYMENT",
    payment: {
      id: payment.id,
      status: payment.status,
      captured: payment.captured,
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      orderId: payment.orderId,
      invoiceId: payment.invoiceId,
      subscriptionId: payment.subscriptionId,
      notes: payment.notes,
      method: payment.method
    },
    invoice: invoice ? {
      id: invoice.id,
      status: invoice.status,
      amountMinor: invoice.amountMinor,
      amountPaidMinor: invoice.amountPaidMinor,
      currency: invoice.currency,
      orderId: invoice.orderId,
      paymentId: invoice.paymentId,
      subscriptionId: invoice.subscriptionId,
      notes: invoice.notes
    } : null,
    checkout: {
      id: checkout.id,
      tenantId: checkout.tenantId,
      subscriptionId: checkout.subscriptionId,
      status: checkout.status,
      requestedPlanId: checkout.requestedPlanId,
      requestedPlanCode: checkout.requestedPlanCode,
      billingCycle: checkout.billingCycle,
      totalDue: Number(checkout.totalDue),
      currency: checkout.currency,
      provider: checkout.provider,
      providerSubscriptionId: checkout.providerSubscriptionId,
      providerOrderId: checkout.providerOrderId,
      providerPaymentId: checkout.providerPaymentId,
      createdAt: checkout.createdAt,
      expiresAt: checkout.expiresAt,
      completedAt: checkout.completedAt
    },
    subscriptionBefore: {
      planCode: checkout.currentPlanCode,
      status: checkout.currentSubscriptionStatus
    },
    existingLocalRecords: existing,
    normalGuards,
    invoiceFallbackGuards,
    guards,
    guardFailures
  }, null, 2));

  if (guardFailures.length > 0) {
    throw new Error(`Safety checks failed: ${guardFailures.join(", ")}`);
  }
  if (!args.apply) {
    console.log("Dry-run passed. Re-run the same command with --apply to reconcile through the existing billing service.");
    return;
  }

  const billing = new BillingService();
  const result = usingInvoiceFallback
    ? await billing.reconcileCheckoutPaymentWithInvoice({
        checkoutId: checkout.id,
        providerPaymentId: payment.id,
        providerOrderId: args.expectedOrderId!,
        providerInvoiceId: args.expectedInvoiceId!,
        providerSubscriptionId: checkout.providerSubscriptionId!,
        expectedPlanCode: args.expectedPlan!,
        expectedBillingCycle: "MONTHLY",
        expectedAmountMinor,
        expectedCurrency: args.expectedCurrency
      })
    : await billing.reconcileCheckoutPayment(payment.subscriptionId!, payment.id);
  if (!result) throw new Error("Billing service could not locate the checkout for the Razorpay subscription");

  const after = await readCheckout(args.checkoutId!);
  if (!after) throw new Error("Checkout disappeared after reconciliation");
  const afterRecords = await localRecordCounts(provider.name, payment.id, args.expectedOrderId!, checkout.id, args.expectedInvoiceId ?? payment.invoiceId);
  const verified =
    after.status === "COMPLETED" &&
    after.providerPaymentId === payment.id &&
    after.currentPlanCode === checkout.requestedPlanCode &&
    after.currentSubscriptionStatus === "ACTIVE" &&
    afterRecords.billingPaymentsByPayment === 1 &&
    afterRecords.subscriptionInvoices === 1 &&
    afterRecords.paymentReceipts === 1;

  console.log(JSON.stringify({
    mode: "APPLIED",
    verified,
    checkout: { id: after.id, status: after.status, providerPaymentId: after.providerPaymentId },
    subscriptionAfter: { planCode: after.currentPlanCode, status: after.currentSubscriptionStatus },
    localRecordsAfter: afterRecords,
    result
  }, null, 2));

  if (!verified) {
    throw new Error("Reconciliation returned but post-condition verification failed; investigate before any further billing action");
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.stack ?? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
