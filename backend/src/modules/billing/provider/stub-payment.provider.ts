import { randomUUID } from "node:crypto";
import type {
  ParsedProviderWebhook,
  PaymentProvider,
  ProviderCheckoutVerification,
  ProviderPaymentSnapshot,
  ProviderPrice,
  ProviderSubscriptionCreateInput,
  ProviderSubscriptionResult,
  SubscriptionUpdateCapability
} from "./payment-provider";

// Deterministic external-boundary fake for local/unit/integration tests only.
// BillingProviderFactory refuses this provider in production.
export class StubPaymentProvider implements PaymentProvider {
  readonly name = "stub";
  private readonly payments = new Map<string, ProviderPaymentSnapshot>();

  async ensurePrice(price: ProviderPrice): Promise<string> {
    return price.providerPlanId ?? `plan_stub_${price.priceVersionId.replace(/-/g, "").slice(0, 18)}`;
  }

  async createSubscription(input: ProviderSubscriptionCreateInput): Promise<ProviderSubscriptionResult> {
    const providerPlanId = await this.ensurePrice(input.price);
    return {
      provider: this.name,
      providerSubscriptionId: `sub_stub_${input.checkoutId.replace(/-/g, "")}`,
      providerPlanId,
      publicKey: "rzp_test_stub",
      amountMinor: input.price.amountMinor,
      currency: input.price.currency,
      status: "created"
    };
  }

  async verifyCheckout(input: ProviderCheckoutVerification): Promise<boolean> {
    return Boolean(
      input.providerSubscriptionId.startsWith("sub_stub_") &&
        input.providerPaymentId.startsWith("pay_stub_") &&
        input.providerSignature === "stub-valid-signature"
    );
  }

  async fetchPayment(paymentId: string): Promise<ProviderPaymentSnapshot> {
    const stored = this.payments.get(paymentId);
    if (stored) return stored;
    const snapshot: ProviderPaymentSnapshot = {
      id: paymentId,
      amountMinor: 0,
      currency: "INR",
      status: "captured",
      method: "upi",
      captured: true,
      paidAt: new Date()
    };
    this.payments.set(paymentId, snapshot);
    return snapshot;
  }

  verifyWebhook(_rawBody: Buffer, signature: string): boolean {
    return signature === "stub-valid-webhook-signature";
  }

  parseWebhook(rawBody: Buffer): ParsedProviderWebhook {
    const payload = JSON.parse(rawBody.toString("utf8")) as Record<string, unknown>;
    return {
      providerEventId: String(payload.id ?? `evt_stub_${randomUUID()}`),
      eventType: String(payload.event ?? "subscription.charged"),
      providerSubscriptionId: typeof payload.subscriptionId === "string" ? payload.subscriptionId : null,
      providerPaymentId: typeof payload.paymentId === "string" ? payload.paymentId : null,
      providerInvoiceId: typeof payload.invoiceId === "string" ? payload.invoiceId : null,
      payload
    };
  }

  subscriptionUpdateCapability(paymentMethodFamily?: string | null): SubscriptionUpdateCapability {
    const normalized = paymentMethodFamily?.toUpperCase();
    return normalized === "UPI" || normalized === "UPI_AUTOPAY" || normalized === "EMANDATE"
      ? "REPLACEMENT_AUTH_REQUIRED"
      : "IN_PLACE";
  }

  async cancelSubscription(_providerSubscriptionId: string, _cancelAtPeriodEnd: boolean): Promise<void> {
    return;
  }
}
