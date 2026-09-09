import { createHmac, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { config } from "../../../core/config";
import { prisma } from "../../../core/prisma/client";
import type {
  ParsedProviderWebhook,
  PaymentProvider,
  ProviderCheckoutVerification,
  ProviderPaymentRecoveryCheckout,
  ProviderPaymentSnapshot,
  ProviderPrice,
  ProviderSubscriptionCreateInput,
  ProviderSubscriptionPayment,
  ProviderSubscriptionResult,
  ProviderSubscriptionSnapshot,
  ProviderSubscriptionUpdateResult,
  SubscriptionUpdateCapability,
  SubscriptionUpdateSchedule
} from "./payment-provider";

type RazorpayConfig = { keyId: string; keySecret: string; webhookSecret: string };

function credentials(): RazorpayConfig {
  const live = config.RAZORPAY_MODE === "live";
  const keyId = live ? config.RAZORPAY_KEY_ID_LIVE : config.RAZORPAY_KEY_ID_TEST;
  const keySecret = live ? config.RAZORPAY_KEY_SECRET_LIVE : config.RAZORPAY_KEY_SECRET_TEST;
  const webhookSecret = live ? config.RAZORPAY_WEBHOOK_SECRET_LIVE : config.RAZORPAY_WEBHOOK_SECRET_TEST;
  if (!keyId || !keySecret || !webhookSecret) {
    throw new AppError("Paid checkout is temporarily unavailable", 503, "BILLING_PROVIDER_NOT_CONFIGURED", {
      userMessage: "Secure payment is not configured yet. Please try again later."
    });
  }
  return { keyId, keySecret, webhookSecret };
}

function safeCompareHex(expectedHex: string, suppliedHex: string) {
  if (!/^[a-f0-9]+$/i.test(suppliedHex)) return false;
  const expected = Buffer.from(expectedHex, "hex");
  const supplied = Buffer.from(suppliedHex, "hex");
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

function unixDate(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? new Date(value * 1000) : null;
}

export class RazorpayPaymentProvider implements PaymentProvider {
  readonly name = "razorpay";

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const { keyId, keySecret } = credentials();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch(`${config.RAZORPAY_API_BASE}${path}`, {
        method,
        headers: {
          Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
          "Content-Type": "application/json"
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal
      });
      const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok) {
        throw new AppError("Razorpay request failed", 502, "BILLING_PROVIDER_ERROR", {
          userMessage: "We could not connect to secure payment right now. Please try again."
        });
      }
      return payload as T;
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError("Razorpay request failed", 502, "BILLING_PROVIDER_ERROR", {
        userMessage: "We could not connect to secure payment right now. Please try again."
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async ensurePrice(price: ProviderPrice): Promise<string> {
    if (price.providerPlanId) return price.providerPlanId;
    if (price.billingCycle === "CUSTOM") {
      throw new AppError("Custom plans are not available for self-serve recurring checkout", 409, "BILLING_PLAN_NOT_SELF_SERVE");
    }

    const lockKey = `billing-price-publication:${this.name}:${price.priceVersionId}`;
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`);
      const existing = await tx.$queryRaw<Array<{ provider: string | null; providerPlanId: string | null }>>(Prisma.sql`
        SELECT "provider", "providerPlanId"
        FROM billing."SaasPriceVersion"
        WHERE "id" = ${price.priceVersionId}::uuid
        FOR UPDATE
      `);
      if (!existing[0]) throw new AppError("Billing price version not found", 404, "BILLING_PRICE_NOT_FOUND");
      if (existing[0].provider === this.name && existing[0].providerPlanId) return existing[0].providerPlanId;
      if (existing[0].provider && existing[0].provider !== this.name) {
        throw new AppError("Billing price is already mapped to another provider", 409, "BILLING_PRICE_PROVIDER_CONFLICT");
      }

      const period = price.billingCycle === "YEARLY" ? "yearly" : "monthly";
      const created = await this.request<{ id: string }>("POST", "/v1/plans", {
        period,
        interval: 1,
        item: {
          name: `BrickOps ${price.planName}`,
          amount: price.amountMinor,
          currency: price.currency,
          description: `BrickOps ${price.planName} ${period} subscription`
        },
        notes: { brickopsPriceVersionId: price.priceVersionId, brickopsPlanCode: price.planCode }
      });
      if (!created.id) throw new AppError("Razorpay plan creation failed", 502, "BILLING_PROVIDER_ERROR");

      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."SaasPriceVersion"
        SET "provider" = ${this.name}, "providerPlanId" = ${created.id}
        WHERE "id" = ${price.priceVersionId}::uuid
      `);
      return created.id;
    }, { timeout: 20_000 });
  }

  async createSubscription(input: ProviderSubscriptionCreateInput): Promise<ProviderSubscriptionResult> {
    const providerPlanId = await this.ensurePrice(input.price);
    const totalCount = input.price.billingCycle === "YEARLY" ? 10 : 120;
    const result = await this.request<{ id: string; status?: string }>("POST", "/v1/subscriptions", {
      plan_id: providerPlanId,
      total_count: totalCount,
      quantity: 1,
      customer_notify: 1,
      notes: {
        brickopsCheckoutId: input.checkoutId,
        brickopsTenantId: input.tenantId,
        billingName: input.billingName,
        billingEmail: input.billingEmail ?? "",
        billingMobile: input.billingMobile
      }
    });
    if (!result.id) throw new AppError("Razorpay subscription creation failed", 502, "BILLING_PROVIDER_ERROR");
    return {
      provider: this.name,
      providerSubscriptionId: result.id,
      providerPlanId,
      publicKey: credentials().keyId,
      amountMinor: input.price.amountMinor,
      currency: input.price.currency,
      status: result.status ?? "created"
    };
  }

  async verifyCheckout(input: ProviderCheckoutVerification): Promise<boolean> {
    const { keySecret } = credentials();
    const expected = createHmac("sha256", keySecret)
      .update(`${input.providerPaymentId}|${input.providerSubscriptionId}`)
      .digest("hex");
    return safeCompareHex(expected, input.providerSignature);
  }

  async fetchPayment(paymentId: string): Promise<ProviderPaymentSnapshot> {
    const payment = await this.request<Record<string, unknown>>("GET", `/v1/payments/${encodeURIComponent(paymentId)}`);
    const paidAtSeconds = typeof payment.created_at === "number" ? payment.created_at : null;
    return {
      id: String(payment.id ?? paymentId),
      amountMinor: Number(payment.amount ?? 0),
      currency: String(payment.currency ?? "INR"),
      status: String(payment.status ?? "unknown"),
      method: typeof payment.method === "string" ? payment.method : null,
      orderId: typeof payment.order_id === "string" ? payment.order_id : null,
      invoiceId: typeof payment.invoice_id === "string" ? payment.invoice_id : null,
      subscriptionId: typeof payment.subscription_id === "string" ? payment.subscription_id : null,
      notes: typeof payment.notes === "object" && payment.notes !== null ? payment.notes as Record<string, unknown> | unknown[] : null,
      captured: typeof payment.captured === "boolean" ? payment.captured : null,
      paidAt: paidAtSeconds ? new Date(paidAtSeconds * 1000) : null,
      raw: {
        id: payment.id,
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status,
        method: payment.method,
        order_id: payment.order_id,
        invoice_id: payment.invoice_id,
        subscription_id: payment.subscription_id,
        notes: payment.notes,
        captured: payment.captured,
        created_at: payment.created_at
      }
    };
  }

  async fetchInvoice(providerInvoiceId: string) {
    const invoice = await this.request<Record<string, unknown>>("GET", `/v1/invoices/${encodeURIComponent(providerInvoiceId)}`);
    return {
      id: String(invoice.id ?? providerInvoiceId),
      status: String(invoice.status ?? "unknown"),
      amountMinor: typeof invoice.amount === "number" ? invoice.amount : null,
      amountPaidMinor: typeof invoice.amount_paid === "number" ? invoice.amount_paid : null,
      currency: typeof invoice.currency === "string" ? invoice.currency : null,
      orderId: typeof invoice.order_id === "string" ? invoice.order_id : null,
      paymentId: typeof invoice.payment_id === "string" ? invoice.payment_id : null,
      subscriptionId: typeof invoice.subscription_id === "string" ? invoice.subscription_id : null,
      notes: typeof invoice.notes === "object" && invoice.notes !== null ? invoice.notes as Record<string, unknown> | unknown[] : null,
      raw: {
        id: invoice.id,
        status: invoice.status,
        amount: invoice.amount,
        amount_paid: invoice.amount_paid,
        currency: invoice.currency,
        order_id: invoice.order_id,
        payment_id: invoice.payment_id,
        subscription_id: invoice.subscription_id,
        notes: invoice.notes
      }
    };
  }

  async fetchSubscription(providerSubscriptionId: string): Promise<ProviderSubscriptionSnapshot> {
    const subscription = await this.request<Record<string, unknown>>("GET", `/v1/subscriptions/${encodeURIComponent(providerSubscriptionId)}`);
    return {
      id: String(subscription.id ?? providerSubscriptionId),
      providerPlanId: typeof subscription.plan_id === "string" ? subscription.plan_id : null,
      status: String(subscription.status ?? "unknown"),
      paymentMethodFamily: typeof subscription.payment_method === "string" ? subscription.payment_method : null,
      currentStart: unixDate(subscription.current_start),
      currentEnd: unixDate(subscription.current_end),
      endedAt: unixDate(subscription.ended_at ?? subscription.end_at),
      hasScheduledChanges: Boolean(subscription.has_scheduled_changes),
      changeScheduledAt: unixDate(subscription.change_scheduled_at),
      shortUrl: typeof subscription.short_url === "string" ? subscription.short_url : null,
      raw: {
        id: subscription.id,
        plan_id: subscription.plan_id,
        status: subscription.status,
        payment_method: subscription.payment_method,
        current_start: subscription.current_start,
        current_end: subscription.current_end,
        ended_at: subscription.ended_at,
        has_scheduled_changes: subscription.has_scheduled_changes,
        change_scheduled_at: subscription.change_scheduled_at,
        short_url: subscription.short_url
      }
    };
  }

  async fetchLatestSubscriptionPayment(providerSubscriptionId: string): Promise<ProviderSubscriptionPayment | null> {
    const collection = await this.request<{ items?: Array<Record<string, unknown>> }>(
      "GET",
      `/v1/invoices?subscription_id=${encodeURIComponent(providerSubscriptionId)}`
    );
    const paid = (collection.items ?? [])
      .filter((invoice) => invoice.status === "paid" && typeof invoice.payment_id === "string")
      .sort((a, b) => Number(b.paid_at ?? b.date ?? 0) - Number(a.paid_at ?? a.date ?? 0))[0];
    if (!paid || typeof paid.payment_id !== "string") return null;
    return {
      paymentId: paid.payment_id,
      providerInvoiceId: typeof paid.id === "string" ? paid.id : null,
      paidAt: unixDate(paid.paid_at),
      amountMinor: typeof paid.amount_paid === "number" ? paid.amount_paid : typeof paid.amount === "number" ? paid.amount : null,
      currency: typeof paid.currency === "string" && paid.currency ? paid.currency : null
    };
  }

  async preparePaymentRecoveryCheckout(providerSubscriptionId: string): Promise<ProviderPaymentRecoveryCheckout> {
    const snapshot = await this.fetchSubscription(providerSubscriptionId);
    if (!["active", "pending", "halted"].includes(snapshot.status)) {
      throw new AppError("Subscription cannot update its payment method in the current provider state", 409, "BILLING_PAYMENT_RECOVERY_UNAVAILABLE", {
        userMessage: "Payment recovery is not available for this subscription state. Refresh billing status or contact support if the issue persists."
      });
    }
    return {
      provider: this.name,
      providerSubscriptionId,
      publicKey: credentials().keyId,
      subscriptionCardChange: true
    };
  }

  verifyWebhook(rawBody: Buffer, signature: string): boolean {
    const live = config.RAZORPAY_MODE === "live";
    const webhookSecret = live ? config.RAZORPAY_WEBHOOK_SECRET_LIVE : config.RAZORPAY_WEBHOOK_SECRET_TEST;
    if (!webhookSecret) return false;
    const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
    return safeCompareHex(expected, signature);
  }

  parseWebhook(rawBody: Buffer): ParsedProviderWebhook {
    const payload = JSON.parse(rawBody.toString("utf8")) as Record<string, any>;
    const subscription = payload.payload?.subscription?.entity;
    const payment = payload.payload?.payment?.entity;
    const invoice = payload.payload?.invoice?.entity;
    return {
      providerEventId: String(payload.id ?? `${payload.event ?? "unknown"}:${subscription?.id ?? ""}:${payment?.id ?? ""}:${invoice?.id ?? ""}`),
      eventType: String(payload.event ?? "unknown"),
      providerSubscriptionId: typeof subscription?.id === "string" ? subscription.id : typeof payment?.subscription_id === "string" ? payment.subscription_id : null,
      providerPaymentId: typeof payment?.id === "string" ? payment.id : null,
      providerInvoiceId: typeof invoice?.id === "string" ? invoice.id : null,
      payload
    };
  }

  subscriptionUpdateCapability(paymentMethodFamily?: string | null): SubscriptionUpdateCapability {
    const method = paymentMethodFamily?.toUpperCase();
    if (method === "UPI" || method === "UPI_AUTOPAY" || method === "EMANDATE") return "REPLACEMENT_AUTH_REQUIRED";
    return "IN_PLACE";
  }

  async updateSubscriptionPlan(
    providerSubscriptionId: string,
    providerPlanId: string,
    schedule: SubscriptionUpdateSchedule
  ): Promise<ProviderSubscriptionUpdateResult> {
    const result = await this.request<Record<string, unknown>>(
      "PATCH",
      `/v1/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
      {
        plan_id: providerPlanId,
        schedule_change_at: schedule,
        customer_notify: true
      }
    );
    const changeScheduledAt = typeof result.change_scheduled_at === "number" ? new Date(result.change_scheduled_at * 1000) : null;
    return {
      providerSubscriptionId: String(result.id ?? providerSubscriptionId),
      providerPlanId: String(result.plan_id ?? providerPlanId),
      status: String(result.status ?? "unknown"),
      hasScheduledChanges: Boolean(result.has_scheduled_changes),
      changeScheduledAt
    };
  }

  async cancelScheduledUpdate(providerSubscriptionId: string): Promise<void> {
    await this.request("POST", `/v1/subscriptions/${encodeURIComponent(providerSubscriptionId)}/cancel_scheduled_changes`);
  }

  async cancelSubscription(providerSubscriptionId: string, cancelAtPeriodEnd: boolean): Promise<void> {
    await this.request("POST", `/v1/subscriptions/${encodeURIComponent(providerSubscriptionId)}/cancel`, {
      cancel_at_cycle_end: cancelAtPeriodEnd ? 1 : 0
    });
  }
}
