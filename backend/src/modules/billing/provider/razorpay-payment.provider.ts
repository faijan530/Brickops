import { createHmac, timingSafeEqual } from "node:crypto";
import { AppError } from "../../../core/exceptions/app-error";
import { config } from "../../../core/config";
import type {
  ParsedProviderWebhook,
  PaymentProvider,
  ProviderCheckoutVerification,
  ProviderPaymentSnapshot,
  ProviderPrice,
  ProviderSubscriptionCreateInput,
  ProviderSubscriptionResult,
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
    return created.id;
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
      subscriptionId: typeof payment.subscription_id === "string" ? payment.subscription_id : null,
      captured: typeof payment.captured === "boolean" ? payment.captured : null,
      paidAt: paidAtSeconds ? new Date(paidAtSeconds * 1000) : null,
      raw: {
        id: payment.id,
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status,
        method: payment.method,
        order_id: payment.order_id,
        subscription_id: payment.subscription_id,
        captured: payment.captured,
        created_at: payment.created_at
      }
    };
  }

  verifyWebhook(rawBody: Buffer, signature: string): boolean {
    const { webhookSecret } = credentials();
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
