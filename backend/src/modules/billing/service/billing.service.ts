import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { BillingRepository, type BillingAccountRow, type CheckoutRow } from "../repository/billing.repository";
import { getBillingProvider } from "../provider/billing-provider.factory";
import type { ProviderInvoiceSnapshot, ProviderPaymentSnapshot } from "../provider/payment-provider";
import type { BillingAccountInput, CheckoutConfirmInput, CheckoutCreateInput } from "../validator/billing.validator";

const MINUTE_MS = 60_000;

type ProviderSubscriptionRow = {
  id: string;
  tenantId: string;
  subscriptionId: string;
  priceVersionId: string;
  provider: string;
  providerSubscriptionId: string;
  providerPlanId: string | null;
  paymentMethodFamily: string | null;
  status: string;
  currentStart: Date | null;
  currentEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  metadata: Record<string, unknown> | null;
};

export type InvoiceBackedCheckoutReconciliationInput = {
  checkoutId: string;
  providerPaymentId: string;
  providerOrderId: string;
  providerInvoiceId: string;
  providerSubscriptionId: string;
  expectedPlanCode: string;
  expectedBillingCycle: "MONTHLY" | "YEARLY";
  expectedAmountMinor: number;
  expectedCurrency: string;
};

function asNumber(value: unknown) {
  return Number(value ?? 0);
}

function money(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function addBillingPeriod(start: Date, cycle: "MONTHLY" | "YEARLY") {
  const end = new Date(start);
  if (cycle === "YEARLY") end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  return end;
}

function indianFinancialYear(date: Date) {
  const ist = new Date(date.getTime() + 330 * MINUTE_MS);
  const year = ist.getUTCFullYear();
  const start = ist.getUTCMonth() >= 3 ? year : year - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

function formatNumber(prefix: string, financialYear: string, sequence: number) {
  return `${prefix}/${financialYear}/${String(sequence).padStart(6, "0")}`;
}

function sellerSnapshot() {
  return {
    legalName: config.BILLING_SELLER_LEGAL_NAME,
    gstin: config.BILLING_SELLER_GSTIN ?? null,
    address: config.BILLING_SELLER_ADDRESS ?? null,
    state: config.BILLING_SELLER_STATE ?? null,
    stateCode: config.BILLING_SELLER_STATE_CODE ?? null,
    supportEmail: config.BILLING_SELLER_SUPPORT_EMAIL ?? null
  };
}

function recipientSnapshot(account: BillingAccountRow) {
  return {
    billingName: account.billingName,
    billingEmail: account.billingEmail,
    billingMobile: account.billingMobile,
    gstin: account.gstin,
    addressLine1: account.addressLine1,
    addressLine2: account.addressLine2,
    city: account.city,
    state: account.state,
    stateCode: account.stateCode,
    postalCode: account.postalCode,
    country: account.country
  };
}

function taxBreakdown(taxAmount: number, account: BillingAccountRow) {
  if (taxAmount <= 0) return { cgst: 0, sgst: 0, igst: 0 };
  if (!config.BILLING_SELLER_GSTIN || !config.BILLING_SELLER_STATE_CODE || !account.stateCode) {
    throw new AppError("GST billing profile is incomplete", 503, "BILLING_TAX_PROFILE_INCOMPLETE", {
      userMessage: "Paid checkout is temporarily unavailable while billing tax details are being configured."
    });
  }
  if (config.BILLING_SELLER_STATE_CODE === account.stateCode) {
    const half = money(taxAmount / 2);
    return { cgst: half, sgst: money(taxAmount - half), igst: 0 };
  }
  return { cgst: 0, sgst: 0, igst: taxAmount };
}

function checkoutView(checkout: CheckoutRow) {
  return {
    id: checkout.id,
    requestedPlanId: checkout.requestedPlanId,
    priceVersionId: checkout.priceVersionId,
    billingCycle: checkout.billingCycle,
    currency: checkout.currency,
    subtotal: asNumber(checkout.subtotal),
    discountAmount: asNumber(checkout.discountAmount),
    taxableAmount: asNumber(checkout.taxableAmount),
    taxAmount: asNumber(checkout.taxAmount),
    totalDue: asNumber(checkout.totalDue),
    status: checkout.status,
    provider: checkout.provider,
    providerSubscriptionId: checkout.providerSubscriptionId,
    expiresAt: checkout.expiresAt,
    completedAt: checkout.completedAt
  };
}

function noteCheckoutId(notes: ProviderPaymentSnapshot["notes"]) {
  if (!notes || Array.isArray(notes)) return null;
  const value = notes.brickopsCheckoutId ?? notes.brickops_checkout_id;
  return typeof value === "string" ? value : null;
}

export class BillingService {
  private readonly repository = new BillingRepository();

  async publicPlans() {
    const rows = await this.repository.listPublicPlans();
    const grouped = new Map<string, any>();
    for (const row of rows) {
      const plan = grouped.get(row.planId) ?? {
        id: row.planId,
        code: row.code,
        name: row.name,
        maxPlants: row.maxPlants,
        maxUsers: row.maxUsers,
        features: row.features,
        sortOrder: row.sortOrder,
        isRecommended: row.code === "PRO",
        ctaMode: row.code === "FREE" ? "START_FREE" : "CHOOSE_PLAN",
        prices: [] as Array<Record<string, unknown>>
      };
      if (row.priceVersionId && row.billingCycle && row.amount !== null) {
        plan.prices.push({
          priceVersionId: row.priceVersionId,
          version: row.version,
          billingCycle: row.billingCycle,
          amount: asNumber(row.amount),
          currency: row.currency ?? "INR",
          taxBehavior: row.taxBehavior ?? "EXCLUSIVE"
        });
      }
      grouped.set(row.planId, plan);
    }
    return Array.from(grouped.values()).map((plan) => {
      const monthly = plan.prices.find((p: any) => p.billingCycle === "MONTHLY");
      const yearly = plan.prices.find((p: any) => p.billingCycle === "YEARLY");
      const annualSavingPercent = monthly && yearly && monthly.amount > 0
        ? Math.max(0, Math.round((1 - yearly.amount / (monthly.amount * 12)) * 100))
        : 0;
      return { ...plan, annualSavingPercent };
    });
  }

  async ensureBillingAccount(tenantId: string) {
    const existing = await this.repository.getBillingAccount(tenantId);
    if (existing) return existing;
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { users: { where: { role: { name: "Owner" }, status: "ACTIVE", deletedAt: null }, take: 1 } }
    });
    if (!tenant || !tenant.users[0]) throw new AppError("Tenant billing identity not found", 404, "BILLING_ACCOUNT_SOURCE_NOT_FOUND");
    const owner = tenant.users[0];
    return this.repository.upsertBillingAccount({
      id: randomUUID(),
      tenantId,
      billingName: tenant.businessName,
      billingEmail: owner.email,
      billingMobile: owner.mobile,
      gstin: tenant.gstin
    });
  }

  getBillingAccount(tenantId: string) {
    return this.ensureBillingAccount(tenantId);
  }

  updateBillingAccount(tenantId: string, input: BillingAccountInput) {
    return this.repository.upsertBillingAccount({ id: randomUUID(), tenantId, ...input });
  }

  async createCheckout(tenantId: string, input: CheckoutCreateInput) {
    if (input.planCode === "FREE") throw new AppError("FREE does not require checkout", 409, "BILLING_FREE_NO_CHECKOUT");
    const price = await this.repository.findPrice(input.planCode, input.billingCycle);
    if (!price) throw new AppError("Selected public price is unavailable", 404, "BILLING_PRICE_NOT_FOUND");
    if (asNumber(price.amount) <= 0) throw new AppError("Selected plan does not require payment", 409, "BILLING_PRICE_ZERO");

    const subscription = await prisma.tenantSubscription.findUnique({ where: { tenantId }, include: { plan: true } });
    if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
    if (subscription.plan.code !== "FREE" && subscription.planId === price.planId && subscription.status === "ACTIVE") {
      throw new AppError("This plan is already active", 409, "BILLING_PLAN_ALREADY_ACTIVE");
    }

    const billingAccount = await this.ensureBillingAccount(tenantId);
    const subtotal = money(asNumber(price.amount));
    const discountAmount = 0;
    const taxableAmount = money(subtotal - discountAmount);
    const taxAmount = money(taxableAmount * (config.BILLING_GST_RATE_BPS / 10000));
    taxBreakdown(taxAmount, billingAccount);
    const totalDue = money(taxableAmount + taxAmount);
    const checkout = await this.repository.createCheckout({
      id: randomUUID(),
      tenantId,
      subscriptionId: subscription.id,
      requestedPlanId: price.planId,
      priceVersionId: price.id,
      billingCycle: input.billingCycle,
      currency: price.currency,
      subtotal,
      discountAmount,
      taxableAmount,
      taxAmount,
      totalDue,
      idempotencyKey: input.idempotencyKey,
      expiresAt: new Date(Date.now() + config.BILLING_CHECKOUT_TTL_MINUTES * MINUTE_MS)
    });

    if (checkout.status === "COMPLETED") return { checkout: checkoutView(checkout), providerCheckout: null };
    if (checkout.providerSubscriptionId) {
      return {
        checkout: checkoutView(checkout),
        providerCheckout: {
          provider: checkout.provider,
          providerSubscriptionId: checkout.providerSubscriptionId,
          publicKey: config.BILLING_PROVIDER === "stub" ? "rzp_test_stub" : (config.RAZORPAY_MODE === "live" ? config.RAZORPAY_KEY_ID_LIVE : config.RAZORPAY_KEY_ID_TEST),
          amountMinor: Math.round(asNumber(checkout.totalDue) * 100),
          currency: checkout.currency
        }
      };
    }

    const provider = getBillingProvider();
    await this.repository.setCheckoutStatus(tenantId, checkout.id, "PROVIDER_PENDING");
    try {
      const providerResult = await provider.createSubscription({
        checkoutId: checkout.id,
        tenantId,
        billingName: billingAccount.billingName,
        billingEmail: billingAccount.billingEmail,
        billingMobile: billingAccount.billingMobile,
        price: {
          priceVersionId: price.id,
          planCode: price.planCode,
          planName: price.planName,
          billingCycle: price.billingCycle,
          amountMinor: Math.round(totalDue * 100),
          currency: price.currency,
          providerPlanId: price.provider === provider.name ? price.providerPlanId : null
        }
      });
      await this.repository.setCheckoutProvider({
        tenantId,
        checkoutId: checkout.id,
        provider: providerResult.provider,
        providerSubscriptionId: providerResult.providerSubscriptionId,
        providerPlanId: providerResult.providerPlanId
      });
      const refreshed = await this.repository.getCheckout(tenantId, checkout.id);
      return {
        checkout: checkoutView(refreshed ?? checkout),
        providerCheckout: {
          provider: providerResult.provider,
          providerSubscriptionId: providerResult.providerSubscriptionId,
          publicKey: providerResult.publicKey,
          amountMinor: providerResult.amountMinor,
          currency: providerResult.currency
        }
      };
    } catch (error) {
      await this.repository.setCheckoutStatus(tenantId, checkout.id, "FAILED");
      throw error;
    }
  }

  async getCheckout(tenantId: string, checkoutId: string) {
    const checkout = await this.repository.getCheckout(tenantId, checkoutId);
    if (!checkout) throw new AppError("Checkout not found", 404, "BILLING_CHECKOUT_NOT_FOUND");
    if (checkout.expiresAt.getTime() <= Date.now() && !["COMPLETED", "CANCELLED", "EXPIRED"].includes(checkout.status)) {
      await this.repository.setCheckoutStatus(tenantId, checkoutId, "EXPIRED");
      checkout.status = "EXPIRED";
    }
    return checkoutView(checkout);
  }

  async confirmCheckout(tenantId: string, checkoutId: string, input: CheckoutConfirmInput) {
    const checkout = await this.repository.getCheckout(tenantId, checkoutId);
    if (!checkout) throw new AppError("Checkout not found", 404, "BILLING_CHECKOUT_NOT_FOUND");
    if (checkout.status === "COMPLETED") return this.completedCheckoutResult(tenantId, checkoutId);
    if (checkout.expiresAt.getTime() <= Date.now()) throw new AppError("Checkout has expired", 409, "BILLING_CHECKOUT_EXPIRED");
    if (!checkout.providerSubscriptionId || input.providerSubscriptionId !== checkout.providerSubscriptionId) {
      throw new AppError("Payment subscription does not match checkout", 400, "BILLING_PROVIDER_REFERENCE_MISMATCH");
    }

    const provider = getBillingProvider();
    if (checkout.provider !== provider.name) throw new AppError("Payment provider mismatch", 400, "BILLING_PROVIDER_REFERENCE_MISMATCH");
    const verified = await provider.verifyCheckout(input);
    if (!verified) throw new AppError("Payment verification failed", 400, "BILLING_SIGNATURE_INVALID", { userMessage: "We could not verify this payment. Please do not pay again until the status is refreshed." });

    return this.completeCheckoutFromProvider(checkout, input.providerPaymentId, "BROWSER_CALLBACK");
  }

  async reconcileCheckoutPayment(providerSubscriptionId: string, providerPaymentId: string) {
    const provider = getBillingProvider();
    const rows = await prisma.$queryRaw<CheckoutRow[]>(Prisma.sql`
      SELECT * FROM billing."CheckoutSession"
      WHERE "provider" = ${provider.name} AND "providerSubscriptionId" = ${providerSubscriptionId}
      ORDER BY "createdAt" DESC
      LIMIT 1
    `);
    const checkout = rows[0];
    if (!checkout) return null;
    if (checkout.status === "COMPLETED") return this.completedCheckoutResult(checkout.tenantId, checkout.id);
    return this.completeCheckoutFromProvider(checkout, providerPaymentId, "WEBHOOK_RECONCILIATION");
  }

  async reconcileCheckoutPaymentWithInvoice(input: InvoiceBackedCheckoutReconciliationInput) {
    const provider = getBillingProvider();
    if (provider.name !== "razorpay") {
      throw new AppError("Invoice-backed repair is restricted to Razorpay", 409, "BILLING_PROVIDER_REFERENCE_MISMATCH");
    }
    const rows = await prisma.$queryRaw<Array<CheckoutRow & { requestedPlanCode: string }>>(Prisma.sql`
      SELECT c.*, p."code" AS "requestedPlanCode"
      FROM billing."CheckoutSession" c
      JOIN public."SaasPlan" p ON p."id" = c."requestedPlanId"
      WHERE c."id" = ${input.checkoutId}::uuid
      LIMIT 1
    `);
    const checkout = rows[0];
    if (!checkout) throw new AppError("Checkout not found", 404, "BILLING_CHECKOUT_NOT_FOUND");
    if (checkout.status === "COMPLETED") return this.completedCheckoutResult(checkout.tenantId, checkout.id);

    const payment = await provider.fetchPayment(input.providerPaymentId);
    const invoice = await provider.fetchInvoice(input.providerInvoiceId);
    this.assertInvoiceBackedCheckoutPayment(checkout, checkout.requestedPlanCode, payment, invoice, input);
    await this.assertNoConflictingLocalBillingDocuments(checkout, payment, invoice);
    return this.completeCheckoutFromProvider(checkout, input.providerPaymentId, "WEBHOOK_RECONCILIATION", invoice);
  }

  private async completeCheckoutFromProvider(checkout: CheckoutRow, providerPaymentId: string, source: "BROWSER_CALLBACK" | "WEBHOOK_RECONCILIATION", invoiceEvidence?: ProviderInvoiceSnapshot) {
    const provider = getBillingProvider();
    if (!checkout.providerSubscriptionId || checkout.provider !== provider.name) {
      throw new AppError("Payment provider mismatch", 400, "BILLING_PROVIDER_REFERENCE_MISMATCH");
    }

    await this.repository.setCheckoutStatus(checkout.tenantId, checkout.id, "CONFIRMING", providerPaymentId);
    const payment = await provider.fetchPayment(providerPaymentId);
    if (invoiceEvidence) {
      this.assertInvoiceEvidenceForCheckout(checkout, payment, invoiceEvidence);
    } else if (!payment.subscriptionId && provider.name === "razorpay") {
      if (!payment.invoiceId) {
        throw new AppError("Payment is missing invoice reference for fallback reconciliation", 409, "BILLING_PAYMENT_RECONCILIATION_FAILED", {
          userMessage: "Your payment is still being confirmed. Please refresh the billing status instead of paying again."
        });
      }
      const invoice = await provider.fetchInvoice(payment.invoiceId);
      this.assertInvoiceEvidenceForCheckout(checkout, payment, invoice);
      invoiceEvidence = invoice;
    } else {
      this.assertCheckoutPayment(checkout, payment, providerPaymentId);
    }

    return prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<CheckoutRow[]>(Prisma.sql`
        SELECT * FROM billing."CheckoutSession"
        WHERE "id" = ${checkout.id}::uuid AND "tenantId" = ${checkout.tenantId}::uuid
        FOR UPDATE
      `);
      const locked = lockedRows[0];
      if (!locked) throw new AppError("Checkout not found", 404, "BILLING_CHECKOUT_NOT_FOUND");
      if (locked.status === "COMPLETED") return this.completedCheckoutResult(checkout.tenantId, checkout.id, tx);
      if (locked.providerPaymentId && locked.providerPaymentId !== providerPaymentId) {
        throw new AppError("Checkout already has a different payment", 409, "BILLING_CHECKOUT_PAYMENT_CONFLICT");
      }

      const price = await this.repository.findPriceById(locked.priceVersionId, tx);
      if (!price || price.planId !== locked.requestedPlanId) throw new AppError("Checkout price snapshot is invalid", 409, "BILLING_PRICE_SNAPSHOT_INVALID");
      const accountRows = await tx.$queryRaw<BillingAccountRow[]>(Prisma.sql`SELECT * FROM billing."BillingAccount" WHERE "tenantId" = ${checkout.tenantId}::uuid LIMIT 1`);
      const account = accountRows[0];
      if (!account) throw new AppError("Billing account is missing", 409, "BILLING_ACCOUNT_MISSING");

      const existingPayment = await tx.$queryRaw<Array<{ id: string; invoiceId: string | null }>>(Prisma.sql`
        SELECT "id", "invoiceId" FROM billing."BillingPayment"
        WHERE "provider" = ${provider.name} AND "providerPaymentId" = ${payment.id} LIMIT 1
      `);
      if (existingPayment[0]) return this.completedCheckoutResult(checkout.tenantId, checkout.id, tx);

      const now = payment.paidAt ?? new Date();
      const periodEnd = addBillingPeriod(now, locked.billingCycle === "YEARLY" ? "YEARLY" : "MONTHLY");
      const subscription = await tx.tenantSubscription.findUnique({ where: { tenantId: checkout.tenantId } });
      if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
      const previousStatus = subscription.status;

      await tx.tenantSubscription.update({
        where: { tenantId: checkout.tenantId },
        data: {
          planId: locked.requestedPlanId,
          status: "ACTIVE",
          trialStartedAt: null,
          trialEndsAt: null,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          graceEndsAt: null,
          cancelAtPeriodEnd: false,
          cancelledAt: null,
          suspendedAt: null,
          suspensionReason: null
        }
      });

      await tx.$executeRaw(Prisma.sql`
        INSERT INTO billing."ProviderSubscription" (
          "id", "tenantId", "subscriptionId", "priceVersionId", "provider", "providerSubscriptionId", "providerPlanId",
          "paymentMethodFamily", "status", "currentStart", "currentEnd", "cancelAtPeriodEnd", "metadata", "createdAt", "updatedAt"
        ) VALUES (
          ${randomUUID()}::uuid, ${checkout.tenantId}::uuid, ${locked.subscriptionId}::uuid, ${locked.priceVersionId}::uuid, ${provider.name},
          ${locked.providerSubscriptionId}, ${price.providerPlanId ?? null}, ${payment.method ?? null}, 'ACTIVE', ${now}, ${periodEnd}, false,
          CAST(${JSON.stringify({ lastPaymentId: payment.id, lastConfirmationSource: source })} AS jsonb), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
        ON CONFLICT ("provider", "providerSubscriptionId") DO UPDATE SET
          "priceVersionId" = EXCLUDED."priceVersionId", "paymentMethodFamily" = EXCLUDED."paymentMethodFamily", "status" = 'ACTIVE',
          "currentStart" = EXCLUDED."currentStart", "currentEnd" = EXCLUDED."currentEnd", "metadata" = EXCLUDED."metadata", "updatedAt" = CURRENT_TIMESTAMP
      `);

      const documents = await this.insertPaymentDocuments(tx, {
        tenantId: checkout.tenantId,
        subscriptionId: locked.subscriptionId,
        priceVersionId: locked.priceVersionId,
        checkoutId: checkout.id,
        priceName: price.planName,
        billingCycle: locked.billingCycle,
        currency: locked.currency,
        subtotal: asNumber(locked.subtotal),
        discount: asNumber(locked.discountAmount),
        taxable: asNumber(locked.taxableAmount),
        tax: asNumber(locked.taxAmount),
        total: asNumber(locked.totalDue),
        periodStart: now,
        periodEnd,
        account,
        payment,
        invoiceProviderSubscriptionId: invoiceEvidence?.subscriptionId ?? null,
        providerInvoiceId: invoiceEvidence?.id ?? null
      });

      await tx.subscriptionEvent.create({
        data: {
          tenantId: checkout.tenantId,
          subscriptionId: locked.subscriptionId,
          eventType: "SELF_SERVE_PAYMENT_CONFIRMED",
          previousStatus,
          newStatus: "ACTIVE",
          reason: source === "WEBHOOK_RECONCILIATION" ? "Provider webhook reconciled self-serve checkout" : "Provider-verified self-serve checkout",
          idempotencyKey: `billing-payment-${provider.name}-${payment.id}`,
          metadata: {
            checkoutId: checkout.id,
            planId: locked.requestedPlanId,
            planCode: price.planCode,
            priceVersionId: locked.priceVersionId,
            billingCycle: locked.billingCycle,
            paymentId: documents.paymentId,
            invoiceId: documents.invoiceId,
            receiptId: documents.receiptId,
            provider: provider.name,
            providerInvoiceId: invoiceEvidence?.id ?? null,
            invoiceBackedPayment: Boolean(invoiceEvidence),
            source
          }
        }
      });

      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."CheckoutSession"
        SET "status" = 'COMPLETED', "providerPaymentId" = ${payment.id}, "completedAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${checkout.id}::uuid AND "tenantId" = ${checkout.tenantId}::uuid
      `);

      return {
        checkout: { ...checkoutView(locked), status: "COMPLETED", completedAt: new Date() },
        subscription: { planCode: price.planCode, status: "ACTIVE", currentPeriodStart: now, currentPeriodEnd: periodEnd },
        invoice: { id: documents.invoiceId, invoiceNumber: documents.invoiceNumber, status: "PAID", totalAmount: documents.total },
        payment: { id: documents.paymentId, paymentNumber: documents.paymentNumber, providerPaymentId: payment.id, amount: documents.total, status: "CONFIRMED" },
        receipt: { id: documents.receiptId, receiptNumber: documents.receiptNumber }
      };
    });
  }

  async recordRecurringCharge(input: {
    providerSubscriptionId: string;
    providerPaymentId: string;
    currentStart?: Date | null;
    currentEnd?: Date | null;
    providerInvoiceId?: string | null;
  }) {
    const provider = getBillingProvider();
    const mappingRows = await prisma.$queryRaw<ProviderSubscriptionRow[]>(Prisma.sql`
      SELECT * FROM billing."ProviderSubscription"
      WHERE "provider" = ${provider.name} AND "providerSubscriptionId" = ${input.providerSubscriptionId}
      LIMIT 1
    `);
    const mapping = mappingRows[0];
    if (!mapping) return null;

    const payment = await provider.fetchPayment(input.providerPaymentId);
    if (payment.id !== input.providerPaymentId || payment.subscriptionId !== input.providerSubscriptionId || (payment.status !== "captured" && payment.status !== "authorized") || payment.captured === false) {
      throw new AppError("Recurring provider payment is not confirmed", 409, "BILLING_RENEWAL_RECONCILIATION_FAILED");
    }

    return prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<ProviderSubscriptionRow[]>(Prisma.sql`
        SELECT * FROM billing."ProviderSubscription"
        WHERE "provider" = ${provider.name} AND "providerSubscriptionId" = ${input.providerSubscriptionId}
        FOR UPDATE
      `);
      const locked = lockedRows[0];
      if (!locked) return null;

      const existingPayment = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT "id" FROM billing."BillingPayment"
        WHERE "provider" = ${provider.name} AND "providerPaymentId" = ${payment.id}
        LIMIT 1
      `);
      if (existingPayment[0]) return { duplicate: true, paymentId: existingPayment[0].id };

      const price = await this.repository.findPriceById(locked.priceVersionId, tx);
      if (!price) throw new AppError("Renewal price snapshot is missing", 409, "BILLING_PRICE_SNAPSHOT_INVALID");
      const accountRows = await tx.$queryRaw<BillingAccountRow[]>(Prisma.sql`SELECT * FROM billing."BillingAccount" WHERE "tenantId" = ${locked.tenantId}::uuid LIMIT 1`);
      const account = accountRows[0];
      if (!account) throw new AppError("Billing account is missing", 409, "BILLING_ACCOUNT_MISSING");

      const subtotal = money(asNumber(price.amount));
      const discount = 0;
      const taxable = subtotal;
      const tax = money(taxable * (config.BILLING_GST_RATE_BPS / 10000));
      taxBreakdown(tax, account);
      const total = money(taxable + tax);
      const expectedMinor = Math.round(total * 100);
      if (payment.amountMinor !== expectedMinor || payment.currency !== price.currency) {
        throw new AppError("Recurring charge amount does not match BrickOps price", 409, "BILLING_RENEWAL_AMOUNT_MISMATCH");
      }

      const now = payment.paidAt ?? new Date();
      const cycle = price.billingCycle === "YEARLY" ? "YEARLY" : "MONTHLY";
      const periodStart = input.currentStart ?? now;
      const periodEnd = input.currentEnd ?? addBillingPeriod(periodStart, cycle);
      const subscription = await tx.tenantSubscription.findUnique({ where: { tenantId: locked.tenantId } });
      if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
      const previousStatus = subscription.status;

      await tx.tenantSubscription.update({
        where: { tenantId: locked.tenantId },
        data: {
          planId: price.planId,
          status: "ACTIVE",
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd,
          graceEndsAt: null,
          suspendedAt: null,
          suspensionReason: null
        }
      });

      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."ProviderSubscription"
        SET "priceVersionId" = ${price.id}::uuid,
            "paymentMethodFamily" = COALESCE(${payment.method ?? null}, "paymentMethodFamily"),
            "status" = 'ACTIVE', "currentStart" = ${periodStart}, "currentEnd" = ${periodEnd},
            "metadata" = COALESCE("metadata", '{}'::jsonb) || CAST(${JSON.stringify({ lastPaymentId: payment.id })} AS jsonb),
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${locked.id}::uuid
      `);

      const documents = await this.insertPaymentDocuments(tx, {
        tenantId: locked.tenantId,
        subscriptionId: locked.subscriptionId,
        priceVersionId: locked.priceVersionId,
        checkoutId: null,
        priceName: price.planName,
        billingCycle: price.billingCycle,
        currency: price.currency,
        subtotal,
        discount,
        taxable,
        tax,
        total,
        periodStart,
        periodEnd,
        account,
        payment,
        providerInvoiceId: input.providerInvoiceId ?? null
      });

      await tx.subscriptionEvent.create({
        data: {
          tenantId: locked.tenantId,
          subscriptionId: locked.subscriptionId,
          eventType: "RECURRING_PAYMENT_CONFIRMED",
          previousStatus,
          newStatus: "ACTIVE",
          reason: "Provider-confirmed recurring subscription charge",
          idempotencyKey: `billing-renewal-${provider.name}-${payment.id}`,
          metadata: {
            priceVersionId: locked.priceVersionId,
            providerSubscriptionId: input.providerSubscriptionId,
            providerPaymentId: payment.id,
            providerInvoiceId: input.providerInvoiceId ?? null,
            invoiceId: documents.invoiceId,
            receiptId: documents.receiptId,
            periodStart: periodStart.toISOString(),
            periodEnd: periodEnd.toISOString()
          }
        }
      });

      return { duplicate: false, ...documents, periodStart, periodEnd };
    });
  }

  private assertCheckoutPayment(checkout: CheckoutRow, payment: ProviderPaymentSnapshot, providerPaymentId: string) {
    const expectedMinor = Math.round(asNumber(checkout.totalDue) * 100);
    if (payment.id !== providerPaymentId || payment.amountMinor !== expectedMinor || payment.currency !== checkout.currency || payment.subscriptionId !== checkout.providerSubscriptionId || (payment.status !== "captured" && payment.status !== "authorized") || payment.captured === false) {
      throw new AppError("Provider payment does not match checkout", 409, "BILLING_PAYMENT_RECONCILIATION_FAILED", { userMessage: "Your payment is still being confirmed. Please refresh the billing status instead of paying again." });
    }
  }

  private assertInvoiceBackedCheckoutPayment(
    checkout: CheckoutRow,
    requestedPlanCode: string,
    payment: ProviderPaymentSnapshot,
    invoice: ProviderInvoiceSnapshot,
    input: InvoiceBackedCheckoutReconciliationInput
  ) {
    const expectedCheckoutMinor = Math.round(asNumber(checkout.totalDue) * 100);
    if (
      checkout.id !== input.checkoutId ||
      checkout.provider !== "razorpay" ||
      checkout.providerSubscriptionId !== input.providerSubscriptionId ||
      Boolean(checkout.providerPaymentId && checkout.providerPaymentId !== input.providerPaymentId) ||
      requestedPlanCode !== input.expectedPlanCode ||
      checkout.billingCycle !== input.expectedBillingCycle ||
      expectedCheckoutMinor !== input.expectedAmountMinor ||
      checkout.currency !== input.expectedCurrency ||
      payment.id !== input.providerPaymentId ||
      payment.status !== "captured" ||
      payment.captured !== true ||
      payment.amountMinor !== input.expectedAmountMinor ||
      payment.currency !== input.expectedCurrency ||
      payment.orderId !== input.providerOrderId ||
      payment.invoiceId !== input.providerInvoiceId ||
      noteCheckoutId(payment.notes) !== input.checkoutId ||
      invoice.id !== input.providerInvoiceId ||
      invoice.status !== "paid" ||
      invoice.paymentId !== input.providerPaymentId ||
      invoice.orderId !== input.providerOrderId ||
      invoice.subscriptionId !== checkout.providerSubscriptionId ||
      invoice.amountMinor !== input.expectedAmountMinor ||
      invoice.amountPaidMinor !== input.expectedAmountMinor ||
      invoice.currency !== input.expectedCurrency
    ) {
      throw new AppError("Invoice-backed payment does not match checkout", 409, "BILLING_PAYMENT_RECONCILIATION_FAILED", { userMessage: "Your payment is still being confirmed. Please refresh the billing status instead of paying again." });
    }
    this.assertInvoiceEvidenceForCheckout(checkout, payment, invoice);
  }

  private assertInvoiceEvidenceForCheckout(checkout: CheckoutRow, payment: ProviderPaymentSnapshot, invoice: ProviderInvoiceSnapshot) {
    const expectedMinor = Math.round(asNumber(checkout.totalDue) * 100);
    if (payment.subscriptionId && payment.subscriptionId !== checkout.providerSubscriptionId) {
      throw new AppError("Provider payment does not match checkout", 409, "BILLING_PAYMENT_RECONCILIATION_FAILED", { userMessage: "Your payment is still being confirmed. Please refresh the billing status instead of paying again." });
    }
    if (
      payment.subscriptionId ||
      payment.status !== "captured" ||
      payment.captured !== true ||
      payment.amountMinor !== expectedMinor ||
      payment.currency !== checkout.currency ||
      !payment.orderId ||
      !payment.invoiceId ||
      payment.invoiceId !== invoice.id ||
      noteCheckoutId(payment.notes) !== checkout.id ||
      invoice.status !== "paid" ||
      invoice.paymentId !== payment.id ||
      invoice.orderId !== payment.orderId ||
      invoice.subscriptionId !== checkout.providerSubscriptionId ||
      invoice.amountMinor !== expectedMinor ||
      invoice.amountPaidMinor !== expectedMinor ||
      invoice.currency !== checkout.currency
    ) {
      throw new AppError("Provider invoice does not safely prove checkout payment", 409, "BILLING_PAYMENT_RECONCILIATION_FAILED", { userMessage: "Your payment is still being confirmed. Please refresh the billing status instead of paying again." });
    }
  }

  private async assertNoConflictingLocalBillingDocuments(checkout: CheckoutRow, payment: ProviderPaymentSnapshot, invoice: ProviderInvoiceSnapshot) {
    const provider = getBillingProvider();
    const rows = await prisma.$queryRaw<Array<{ kind: string; count: number }>>(Prisma.sql`
      SELECT 'payments' AS "kind", COUNT(*)::int AS "count"
      FROM billing."BillingPayment"
      WHERE "provider" = ${provider.name} AND ("providerPaymentId" = ${payment.id} OR "providerOrderId" = ${payment.orderId})
      UNION ALL
      SELECT 'invoices' AS "kind", COUNT(*)::int AS "count"
      FROM billing."SubscriptionInvoice"
      WHERE "checkoutSessionId" = ${checkout.id}::uuid OR "providerInvoiceId" = ${invoice.id}
      UNION ALL
      SELECT 'receipts' AS "kind", COUNT(*)::int AS "count"
      FROM billing."PaymentReceipt"
      WHERE "provider" = ${provider.name} AND "providerPaymentId" = ${payment.id}
      UNION ALL
      SELECT 'events' AS "kind", COUNT(*)::int AS "count"
      FROM public."SubscriptionEvent"
      WHERE "tenantId" = ${checkout.tenantId}::uuid AND (
        "idempotencyKey" = ${`billing-payment-${provider.name}-${payment.id}`}
        OR "metadata"::text ILIKE ${`%${payment.id}%`}
        OR "metadata"::text ILIKE ${`%${checkout.id}%`}
        OR "metadata"::text ILIKE ${`%${invoice.id}%`}
      )
    `);
    const conflicts = rows.filter((row) => row.count > 0).map((row) => `${row.kind}:${row.count}`);
    if (conflicts.length > 0) {
      throw new AppError(`Conflicting billing documents already exist: ${conflicts.join(", ")}`, 409, "BILLING_PAYMENT_RECONCILIATION_FAILED");
    }
  }

  private async insertPaymentDocuments(tx: Prisma.TransactionClient, input: {
    tenantId: string;
    subscriptionId: string;
    priceVersionId: string;
    checkoutId: string | null;
    priceName: string;
    billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
    currency: string;
    subtotal: number;
    discount: number;
    taxable: number;
    tax: number;
    total: number;
    periodStart: Date;
    periodEnd: Date;
    account: BillingAccountRow;
    payment: ProviderPaymentSnapshot;
    invoiceProviderSubscriptionId?: string | null;
    providerInvoiceId: string | null;
  }) {
    const provider = getBillingProvider();
    const fy = indianFinancialYear(input.periodStart);
    const invoiceSeq = await this.repository.nextCounter(fy, "INVOICE", tx);
    const paymentSeq = await this.repository.nextCounter(fy, "PAYMENT", tx);
    const receiptSeq = await this.repository.nextCounter(fy, "RECEIPT", tx);
    const invoiceId = randomUUID();
    const paymentId = randomUUID();
    const receiptId = randomUUID();
    const invoiceNumber = formatNumber(config.BILLING_INVOICE_PREFIX, fy, invoiceSeq);
    const paymentNumber = formatNumber(config.BILLING_PAYMENT_PREFIX, fy, paymentSeq);
    const receiptNumber = formatNumber(config.BILLING_RECEIPT_PREFIX, fy, receiptSeq);
    const splitTax = taxBreakdown(input.tax, input.account);
    const supplier = sellerSnapshot();
    const recipient = recipientSnapshot(input.account);
    const lineItems = [{ description: `BrickOps ${input.priceName} ${input.billingCycle.toLowerCase()} subscription`, quantity: 1, unitAmount: input.subtotal, discountAmount: input.discount, taxableAmount: input.taxable, taxAmount: input.tax, totalAmount: input.total }];

    await tx.$executeRaw(Prisma.sql`
      INSERT INTO billing."SubscriptionInvoice" (
        "id", "invoiceNumber", "financialYear", "tenantId", "subscriptionId", "priceVersionId", "checkoutSessionId", "providerInvoiceId",
        "status", "currency", "subtotal", "discountAmount", "taxableAmount", "cgstAmount", "sgstAmount", "igstAmount", "totalTax", "totalAmount",
        "placeOfSupply", "supplierSnapshot", "recipientSnapshot", "lineItems", "periodStart", "periodEnd", "issuedAt", "paidAt", "createdAt"
      ) VALUES (
        ${invoiceId}::uuid, ${invoiceNumber}, ${fy}, ${input.tenantId}::uuid, ${input.subscriptionId}::uuid, ${input.priceVersionId}::uuid,
        ${input.checkoutId}::uuid, ${input.providerInvoiceId}, 'PAID', ${input.currency}, ${input.subtotal}, ${input.discount}, ${input.taxable},
        ${splitTax.cgst}, ${splitTax.sgst}, ${splitTax.igst}, ${input.tax}, ${input.total}, ${input.account.stateCode ?? input.account.state ?? null},
        CAST(${JSON.stringify(supplier)} AS jsonb), CAST(${JSON.stringify(recipient)} AS jsonb), CAST(${JSON.stringify(lineItems)} AS jsonb),
        ${input.periodStart}, ${input.periodEnd}, ${input.periodStart}, ${input.periodStart}, CURRENT_TIMESTAMP
      )
    `);

    await tx.$executeRaw(Prisma.sql`
      INSERT INTO billing."BillingPayment" (
        "id", "paymentNumber", "tenantId", "subscriptionId", "invoiceId", "checkoutSessionId", "amount", "currency",
        "paymentMethod", "provider", "providerPaymentId", "providerOrderId", "providerSubscriptionId", "status", "paidAt", "metadata", "createdAt", "updatedAt"
      ) VALUES (
        ${paymentId}::uuid, ${paymentNumber}, ${input.tenantId}::uuid, ${input.subscriptionId}::uuid, ${invoiceId}::uuid, ${input.checkoutId}::uuid,
        ${input.total}, ${input.currency}, ${input.payment.method ?? null}, ${provider.name}, ${input.payment.id}, ${input.payment.orderId ?? null},
        ${input.payment.subscriptionId ?? input.invoiceProviderSubscriptionId ?? null}, 'CONFIRMED', ${input.periodStart}, CAST(${JSON.stringify(input.payment.raw ?? {})} AS jsonb), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `);

    await tx.$executeRaw(Prisma.sql`
      INSERT INTO billing."PaymentReceipt" (
        "id", "receiptNumber", "tenantId", "invoiceId", "paymentId", "amount", "currency", "paymentMethod", "provider", "providerPaymentId",
        "paidAt", "supplierSnapshot", "recipientSnapshot", "createdAt"
      ) VALUES (
        ${receiptId}::uuid, ${receiptNumber}, ${input.tenantId}::uuid, ${invoiceId}::uuid, ${paymentId}::uuid, ${input.total}, ${input.currency},
        ${input.payment.method ?? null}, ${provider.name}, ${input.payment.id}, ${input.periodStart}, CAST(${JSON.stringify(supplier)} AS jsonb), CAST(${JSON.stringify(recipient)} AS jsonb), CURRENT_TIMESTAMP
      )
    `);

    return { invoiceId, paymentId, receiptId, invoiceNumber, paymentNumber, receiptNumber, total: input.total };
  }

  private async completedCheckoutResult(tenantId: string, checkoutId: string, tx?: Prisma.TransactionClient) {
    const db = tx ?? prisma;
    const rows = await db.$queryRaw<Array<Record<string, any>>>(Prisma.sql`
      SELECT c."id" AS "checkoutId", c."status", c."completedAt", i."id" AS "invoiceId", i."invoiceNumber", i."totalAmount",
             p."id" AS "paymentId", p."paymentNumber", p."providerPaymentId", r."id" AS "receiptId", r."receiptNumber"
      FROM billing."CheckoutSession" c
      LEFT JOIN billing."SubscriptionInvoice" i ON i."checkoutSessionId" = c."id"
      LEFT JOIN billing."BillingPayment" p ON p."checkoutSessionId" = c."id"
      LEFT JOIN billing."PaymentReceipt" r ON r."paymentId" = p."id"
      WHERE c."id" = ${checkoutId}::uuid AND c."tenantId" = ${tenantId}::uuid
      LIMIT 1
    `);
    const row = rows[0];
    if (!row) throw new AppError("Checkout not found", 404, "BILLING_CHECKOUT_NOT_FOUND");
    return {
      checkout: { id: row.checkoutId, status: row.status, completedAt: row.completedAt },
      invoice: row.invoiceId ? { id: row.invoiceId, invoiceNumber: row.invoiceNumber, totalAmount: asNumber(row.totalAmount), status: "PAID" } : null,
      payment: row.paymentId ? { id: row.paymentId, paymentNumber: row.paymentNumber, providerPaymentId: row.providerPaymentId, status: "CONFIRMED" } : null,
      receipt: row.receiptId ? { id: row.receiptId, receiptNumber: row.receiptNumber } : null
    };
  }

  async listInvoices(tenantId: string) {
    const rows = await this.repository.listInvoices(tenantId);
    return rows.map((row: any) => ({ ...row, subtotal: asNumber(row.subtotal), discountAmount: asNumber(row.discountAmount), taxableAmount: asNumber(row.taxableAmount), cgstAmount: asNumber(row.cgstAmount), sgstAmount: asNumber(row.sgstAmount), igstAmount: asNumber(row.igstAmount), totalTax: asNumber(row.totalTax), totalAmount: asNumber(row.totalAmount) }));
  }

  async getInvoice(tenantId: string, invoiceId: string) {
    const row = await this.repository.getInvoice(tenantId, invoiceId);
    if (!row) throw new AppError("Invoice not found", 404, "BILLING_INVOICE_NOT_FOUND");
    return { ...row, subtotal: asNumber((row as any).subtotal), discountAmount: asNumber((row as any).discountAmount), taxableAmount: asNumber((row as any).taxableAmount), cgstAmount: asNumber((row as any).cgstAmount), sgstAmount: asNumber((row as any).sgstAmount), igstAmount: asNumber((row as any).igstAmount), totalTax: asNumber((row as any).totalTax), totalAmount: asNumber((row as any).totalAmount) };
  }

  async listPayments(tenantId: string) {
    const rows = await this.repository.listPayments(tenantId);
    return rows.map((row: any) => ({ ...row, amount: asNumber(row.amount) }));
  }

  async getReceipt(tenantId: string, receiptId: string) {
    const row = await this.repository.getReceipt(tenantId, receiptId);
    if (!row) throw new AppError("Receipt not found", 404, "BILLING_RECEIPT_NOT_FOUND");
    return { ...row, amount: asNumber((row as any).amount) };
  }
}
