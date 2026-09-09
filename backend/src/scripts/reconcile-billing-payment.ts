import { Prisma } from "@prisma/client";
import { prisma } from "../core/prisma/client";
import { getBillingProvider } from "../modules/billing/provider/billing-provider.factory";
import { BillingService } from "../modules/billing/service/billing.service";

type Args = {
  paymentId?: string;
  checkoutId?: string;
  expectedPlan?: string;
  expectedAmount?: number;
  expectedCurrency: string;
  expectedOrderId?: string;
  apply: boolean;
};

type CheckoutPreviewRow = {
  id: string;
  tenantId: string;
  subscriptionId: string;
  requestedPlanId: string;
  priceVersionId: string;
  billingCycle: string;
  currency: string;
  totalDue: Prisma.Decimal;
  status: string;
  provider: string | null;
  providerSubscriptionId: string | null;
  providerPaymentId: string | null;
  requestedPlanCode: string;
  currentPlanCode: string;
  currentSubscriptionStatus: string;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RAZORPAY_PAYMENT_RE = /^pay_[A-Za-z0-9]+$/;
const RAZORPAY_ORDER_RE = /^order_[A-Za-z0-9]+$/;

function usage() {
  console.log(
    "Usage: npm run billing:reconcile-payment -- " +
      "--payment=<pay_...> --checkout=<uuid> --expected-plan=<PLAN_CODE> --expected-amount=<amount> " +
      "[--expected-currency=INR] [--expected-order=<order_...>] [--apply]"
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
  if (args.expectedOrderId && !RAZORPAY_ORDER_RE.test(args.expectedOrderId)) throw new Error("--expected-order must be a Razorpay order id (order_...)");
  return args;
}

function toMinor(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100);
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
      c."providerPaymentId",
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

async function paymentRecordCount(provider: string, providerPaymentId: string) {
  const rows = await prisma.$queryRaw<Array<{ count: number }>>(Prisma.sql`
    SELECT COUNT(*)::int AS "count"
    FROM billing."BillingPayment"
    WHERE "provider" = ${provider} AND "providerPaymentId" = ${providerPaymentId}
  `);
  return rows[0]?.count ?? 0;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const provider = getBillingProvider();
  if (provider.name !== "razorpay") {
    throw new Error(`This repair command is intentionally restricted to Razorpay; configured provider is ${provider.name}`);
  }

  const payment = await provider.fetchPayment(args.paymentId!);
  if (payment.id !== args.paymentId) throw new Error("Razorpay returned a different payment id");
  if (payment.status !== "captured" || payment.captured !== true) {
    throw new Error(`Payment is not captured (status=${payment.status}, captured=${String(payment.captured)})`);
  }
  if (!payment.subscriptionId) throw new Error("Captured payment has no Razorpay subscription id; refusing automatic reconciliation");

  const checkout = await readCheckout(args.checkoutId!);
  if (!checkout) throw new Error("BrickOps checkout was not found");

  const expectedAmountMinor = toMinor(args.expectedAmount!);
  const checkoutAmountMinor = toMinor(Number(checkout.totalDue));
  const guards = {
    providerMatches: checkout.provider === provider.name,
    subscriptionMatches: checkout.providerSubscriptionId === payment.subscriptionId,
    paymentReferenceCompatible: !checkout.providerPaymentId || checkout.providerPaymentId === payment.id,
    amountMatchesCheckout: checkoutAmountMinor === payment.amountMinor,
    amountMatchesOperatorExpectation: expectedAmountMinor === payment.amountMinor,
    currencyMatchesCheckout: checkout.currency === payment.currency,
    currencyMatchesOperatorExpectation: args.expectedCurrency === payment.currency,
    planMatchesOperatorExpectation: checkout.requestedPlanCode === args.expectedPlan,
    orderMatchesOperatorExpectation: args.expectedOrderId ? payment.orderId === args.expectedOrderId : true
  };
  const guardFailures = Object.entries(guards).filter(([, passed]) => !passed).map(([name]) => name);
  const existingPaymentRecords = await paymentRecordCount(provider.name, payment.id);

  const preview = {
    mode: args.apply ? "APPLY_REQUESTED" : "DRY_RUN",
    payment: {
      id: payment.id,
      status: payment.status,
      captured: payment.captured,
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      orderId: payment.orderId,
      subscriptionId: payment.subscriptionId,
      method: payment.method
    },
    checkout: {
      id: checkout.id,
      tenantId: checkout.tenantId,
      status: checkout.status,
      requestedPlanCode: checkout.requestedPlanCode,
      billingCycle: checkout.billingCycle,
      totalDue: Number(checkout.totalDue),
      currency: checkout.currency,
      provider: checkout.provider,
      providerSubscriptionId: checkout.providerSubscriptionId,
      providerPaymentId: checkout.providerPaymentId
    },
    subscriptionBefore: {
      planCode: checkout.currentPlanCode,
      status: checkout.currentSubscriptionStatus
    },
    existingPaymentRecords,
    guards,
    guardFailures
  };
  console.log(JSON.stringify(preview, null, 2));

  if (guardFailures.length > 0) {
    throw new Error(`Safety checks failed: ${guardFailures.join(", ")}`);
  }
  if (existingPaymentRecords > 1) {
    throw new Error("More than one BrickOps payment record already exists for this Razorpay payment; manual investigation is required");
  }
  if (!args.apply) {
    console.log("Dry-run passed. Re-run the same command with --apply to reconcile through the existing billing service.");
    return;
  }

  const billing = new BillingService();
  const result = await billing.reconcileCheckoutPayment(payment.subscriptionId, payment.id);
  if (!result) throw new Error("Billing service could not locate the checkout for the Razorpay subscription");

  const after = await readCheckout(args.checkoutId!);
  if (!after) throw new Error("Checkout disappeared after reconciliation");
  const paymentRecordsAfter = await paymentRecordCount(provider.name, payment.id);
  const verified =
    after.status === "COMPLETED" &&
    after.providerPaymentId === payment.id &&
    after.currentPlanCode === checkout.requestedPlanCode &&
    after.currentSubscriptionStatus === "ACTIVE" &&
    paymentRecordsAfter === 1;

  console.log(JSON.stringify({
    mode: "APPLIED",
    verified,
    checkout: { id: after.id, status: after.status, providerPaymentId: after.providerPaymentId },
    subscriptionAfter: { planCode: after.currentPlanCode, status: after.currentSubscriptionStatus },
    paymentRecordsAfter,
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
