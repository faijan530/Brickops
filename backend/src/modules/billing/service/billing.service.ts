import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { BillingRepository, type BillingAccountRow, type CheckoutRow } from "../repository/billing.repository";
import { getBillingProvider } from "../provider/billing-provider.factory";
import type { BillingAccountInput, CheckoutConfirmInput, CheckoutCreateInput } from "../validator/billing.validator";

const MINUTE_MS = 60_000;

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
    // Fail before provider authorization if tax configuration would produce an invalid invoice.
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

    await this.repository.setCheckoutStatus(tenantId, checkoutId, "CONFIRMING", input.providerPaymentId);
    const payment = await provider.fetchPayment(input.providerPaymentId);
    const expectedMinor = Math.round(asNumber(checkout.totalDue) * 100);
    if (payment.id !== input.providerPaymentId || payment.amountMinor !== expectedMinor || payment.currency !== checkout.currency || payment.subscriptionId !== checkout.providerSubscriptionId || (payment.status !== "captured" && payment.status !== "authorized") || payment.captured === false) {
      throw new AppError("Provider payment does not match checkout", 409, "BILLING_PAYMENT_RECONCILIATION_FAILED", { userMessage: "Your payment is still being confirmed. Please refresh the billing status instead of paying again." });
    }

    return prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<CheckoutRow[]>(Prisma.sql`
        SELECT * FROM billing."CheckoutSession"
        WHERE "id" = ${checkoutId}::uuid AND "tenantId" = ${tenantId}::uuid
        FOR UPDATE
      `);
      const locked = lockedRows[0];
      if (!locked) throw new AppError("Checkout not found", 404, "BILLING_CHECKOUT_NOT_FOUND");
      if (locked.status === "COMPLETED") return this.completedCheckoutResult(tenantId, checkoutId, tx);
      if (locked.providerPaymentId && locked.providerPaymentId !== input.providerPaymentId) {
        throw new AppError("Checkout already has a different payment", 409, "BILLING_CHECKOUT_PAYMENT_CONFLICT");
      }

      const price = await this.repository.findPriceById(locked.priceVersionId, tx);
      if (!price || price.planId !== locked.requestedPlanId) throw new AppError("Checkout price snapshot is invalid", 409, "BILLING_PRICE_SNAPSHOT_INVALID");
      const accountRows = await tx.$queryRaw<BillingAccountRow[]>(Prisma.sql`SELECT * FROM billing."BillingAccount" WHERE "tenantId" = ${tenantId}::uuid LIMIT 1`);
      const account = accountRows[0];
      if (!account) throw new AppError("Billing account is missing", 409, "BILLING_ACCOUNT_MISSING");

      const existingPayment = await tx.$queryRaw<Array<{ id: string; invoiceId: string | null }>>(Prisma.sql`
        SELECT "id", "invoiceId" FROM billing."BillingPayment"
        WHERE "provider" = ${provider.name} AND "providerPaymentId" = ${payment.id} LIMIT 1
      `);
      if (existingPayment[0]) return this.completedCheckoutResult(tenantId, checkoutId, tx);

      const now = payment.paidAt ?? new Date();
      const periodEnd = addBillingPeriod(now, locked.billingCycle === "YEARLY" ? "YEARLY" : "MONTHLY");
      const subscription = await tx.tenantSubscription.findUnique({ where: { tenantId } });
      if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
      const previousStatus = subscription.status;

      await tx.tenantSubscription.update({
        where: { tenantId },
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
          ${randomUUID()}::uuid, ${tenantId}::uuid, ${locked.subscriptionId}::uuid, ${locked.priceVersionId}::uuid, ${provider.name},
          ${locked.providerSubscriptionId}, ${price.providerPlanId ?? null}, ${payment.method ?? null}, 'ACTIVE', ${now}, ${periodEnd}, false,
          CAST(${JSON.stringify({ lastPaymentId: payment.id })} AS jsonb), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
        ON CONFLICT ("provider", "providerSubscriptionId") DO UPDATE SET
          "priceVersionId" = EXCLUDED."priceVersionId", "paymentMethodFamily" = EXCLUDED."paymentMethodFamily", "status" = 'ACTIVE',
          "currentStart" = EXCLUDED."currentStart", "currentEnd" = EXCLUDED."currentEnd", "updatedAt" = CURRENT_TIMESTAMP
      `);

      const fy = indianFinancialYear(now);
      const invoiceSeq = await this.repository.nextCounter(fy, "INVOICE", tx);
      const paymentSeq = await this.repository.nextCounter(fy, "PAYMENT", tx);
      const receiptSeq = await this.repository.nextCounter(fy, "RECEIPT", tx);
      const invoiceId = randomUUID();
      const paymentId = randomUUID();
      const receiptId = randomUUID();
      const invoiceNumber = formatNumber(config.BILLING_INVOICE_PREFIX, fy, invoiceSeq);
      const paymentNumber = formatNumber(config.BILLING_PAYMENT_PREFIX, fy, paymentSeq);
      const receiptNumber = formatNumber(config.BILLING_RECEIPT_PREFIX, fy, receiptSeq);
      const subtotal = asNumber(locked.subtotal);
      const discount = asNumber(locked.discountAmount);
      const taxable = asNumber(locked.taxableAmount);
      const tax = asNumber(locked.taxAmount);
      const total = asNumber(locked.totalDue);
      const splitTax = taxBreakdown(tax, account);
      const supplier = sellerSnapshot();
      const recipient = recipientSnapshot(account);
      const lineItems = [{ description: `BrickOps ${price.planName} ${locked.billingCycle.toLowerCase()} subscription`, quantity: 1, unitAmount: subtotal, discountAmount: discount, taxableAmount: taxable, taxAmount: tax, totalAmount: total }];

      await tx.$executeRaw(Prisma.sql`
        INSERT INTO billing."SubscriptionInvoice" (
          "id", "invoiceNumber", "financialYear", "tenantId", "subscriptionId", "priceVersionId", "checkoutSessionId",
          "status", "currency", "subtotal", "discountAmount", "taxableAmount", "cgstAmount", "sgstAmount", "igstAmount", "totalTax", "totalAmount",
          "placeOfSupply", "supplierSnapshot", "recipientSnapshot", "lineItems", "periodStart", "periodEnd", "issuedAt", "paidAt", "createdAt"
        ) VALUES (
          ${invoiceId}::uuid, ${invoiceNumber}, ${fy}, ${tenantId}::uuid, ${locked.subscriptionId}::uuid, ${locked.priceVersionId}::uuid, ${checkoutId}::uuid,
          'PAID', ${locked.currency}, ${subtotal}, ${discount}, ${taxable}, ${splitTax.cgst}, ${splitTax.sgst}, ${splitTax.igst}, ${tax}, ${total},
          ${account.stateCode ?? account.state ?? null}, CAST(${JSON.stringify(supplier)} AS jsonb), CAST(${JSON.stringify(recipient)} AS jsonb),
          CAST(${JSON.stringify(lineItems)} AS jsonb), ${now}, ${periodEnd}, ${now}, ${now}, CURRENT_TIMESTAMP
        )
      `);

      await tx.$executeRaw(Prisma.sql`
        INSERT INTO billing."BillingPayment" (
          "id", "paymentNumber", "tenantId", "subscriptionId", "invoiceId", "checkoutSessionId", "amount", "currency",
          "paymentMethod", "provider", "providerPaymentId", "providerOrderId", "providerSubscriptionId", "status", "paidAt", "metadata", "createdAt", "updatedAt"
        ) VALUES (
          ${paymentId}::uuid, ${paymentNumber}, ${tenantId}::uuid, ${locked.subscriptionId}::uuid, ${invoiceId}::uuid, ${checkoutId}::uuid,
          ${total}, ${locked.currency}, ${payment.method ?? null}, ${provider.name}, ${payment.id}, ${payment.orderId ?? null}, ${locked.providerSubscriptionId},
          'CONFIRMED', ${now}, CAST(${JSON.stringify(payment.raw ?? {})} AS jsonb), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `);

      await tx.$executeRaw(Prisma.sql`
        INSERT INTO billing."PaymentReceipt" (
          "id", "receiptNumber", "tenantId", "invoiceId", "paymentId", "amount", "currency", "paymentMethod", "provider", "providerPaymentId",
          "paidAt", "supplierSnapshot", "recipientSnapshot", "createdAt"
        ) VALUES (
          ${receiptId}::uuid, ${receiptNumber}, ${tenantId}::uuid, ${invoiceId}::uuid, ${paymentId}::uuid, ${total}, ${locked.currency},
          ${payment.method ?? null}, ${provider.name}, ${payment.id}, ${now}, CAST(${JSON.stringify(supplier)} AS jsonb), CAST(${JSON.stringify(recipient)} AS jsonb), CURRENT_TIMESTAMP
        )
      `);

      await tx.subscriptionEvent.create({
        data: {
          tenantId,
          subscriptionId: locked.subscriptionId,
          eventType: "SELF_SERVE_PAYMENT_CONFIRMED",
          previousStatus,
          newStatus: "ACTIVE",
          reason: "Provider-verified self-serve checkout",
          idempotencyKey: `billing-payment-${provider.name}-${payment.id}`,
          metadata: {
            checkoutId,
            planId: locked.requestedPlanId,
            planCode: price.planCode,
            priceVersionId: locked.priceVersionId,
            billingCycle: locked.billingCycle,
            paymentId,
            invoiceId,
            receiptId,
            provider: provider.name
          }
        }
      });

      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."CheckoutSession"
        SET "status" = 'COMPLETED', "providerPaymentId" = ${payment.id}, "completedAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${checkoutId}::uuid AND "tenantId" = ${tenantId}::uuid
      `);

      return {
        checkout: { ...checkoutView(locked), status: "COMPLETED", completedAt: new Date() },
        subscription: { planCode: price.planCode, status: "ACTIVE", currentPeriodStart: now, currentPeriodEnd: periodEnd },
        invoice: { id: invoiceId, invoiceNumber, status: "PAID", totalAmount: total },
        payment: { id: paymentId, paymentNumber, providerPaymentId: payment.id, amount: total, status: "CONFIRMED" },
        receipt: { id: receiptId, receiptNumber }
      };
    });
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
