import { randomUUID } from "node:crypto";
import type {
  ParsedProviderWebhook,
  PaymentProvider,
  ProviderCheckoutVerification,
  ProviderInvoiceSnapshot,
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

// Deterministic external-boundary fake for local/unit/integration tests only.
// BillingProviderFactory refuses this provider in production.
export class StubPaymentProvider implements PaymentProvider {
  readonly name = "stub";
  private readonly subscriptionAmounts = new Map<string, { amountMinor: number; currency: string }>();
  private readonly paymentSubscriptions = new Map<string, string>();
  private readonly latestPaymentBySubscription = new Map<string, string>();
  private readonly invoiceBackedPayments = new Map<string, {
    providerSubscriptionId: string;
    providerInvoiceId: string;
    providerOrderId: string;
    checkoutId: string;
    amountMinor: number;
    currency: string;
    wrongPaymentSubscriptionId?: string | null;
    invoiceSubscriptionId?: string | null;
    invoicePaymentId?: string | null;
    invoiceOrderId?: string | null;
    invoiceStatus?: string;
    invoiceAmountMinor?: number | null;
    invoiceAmountPaidMinor?: number | null;
  }>();
  private readonly subscriptionPlans = new Map<string, string>();
  private readonly scheduledPlans = new Map<string, string>();
  private readonly subscriptionStatuses = new Map<string, string>();

  async ensurePrice(price: ProviderPrice): Promise<string> {
    return price.providerPlanId ?? `plan_stub_${price.priceVersionId.replace(/-/g, "").slice(0, 18)}`;
  }

  async createSubscription(input: ProviderSubscriptionCreateInput): Promise<ProviderSubscriptionResult> {
    const providerPlanId = await this.ensurePrice(input.price);
    const providerSubscriptionId = `sub_stub_${input.checkoutId.replace(/-/g, "")}`;
    this.subscriptionAmounts.set(providerSubscriptionId, { amountMinor: input.price.amountMinor, currency: input.price.currency });
    this.subscriptionPlans.set(providerSubscriptionId, providerPlanId);
    this.subscriptionStatuses.set(providerSubscriptionId, "created");
    return { provider: this.name, providerSubscriptionId, providerPlanId, publicKey: "rzp_test_stub", amountMinor: input.price.amountMinor, currency: input.price.currency, status: "created" };
  }

  async verifyCheckout(input: ProviderCheckoutVerification): Promise<boolean> {
    const valid = Boolean(input.providerSubscriptionId.startsWith("sub_stub_") && input.providerPaymentId.startsWith("pay_stub_") && input.providerSignature === "stub-valid-signature" && this.subscriptionAmounts.has(input.providerSubscriptionId));
    if (valid) {
      this.paymentSubscriptions.set(input.providerPaymentId, input.providerSubscriptionId);
      this.latestPaymentBySubscription.set(input.providerSubscriptionId, input.providerPaymentId);
      this.subscriptionStatuses.set(input.providerSubscriptionId, "active");
    }
    return valid;
  }

  async fetchPayment(paymentId: string): Promise<ProviderPaymentSnapshot> {
    const invoiceBacked = this.invoiceBackedPayments.get(paymentId);
    if (invoiceBacked) {
      return {
        id: paymentId,
        amountMinor: invoiceBacked.amountMinor,
        currency: invoiceBacked.currency,
        status: "captured",
        method: "upi",
        orderId: invoiceBacked.providerOrderId,
        invoiceId: invoiceBacked.providerInvoiceId,
        subscriptionId: invoiceBacked.wrongPaymentSubscriptionId ?? null,
        notes: { brickopsCheckoutId: invoiceBacked.checkoutId },
        captured: true,
        paidAt: new Date(),
        raw: {
          testBoundary: true,
          invoice_id: invoiceBacked.providerInvoiceId,
          notes: { brickopsCheckoutId: invoiceBacked.checkoutId }
        }
      };
    }
    const subscriptionId = this.paymentSubscriptions.get(paymentId);
    if (!subscriptionId) throw new Error("Unknown stub payment");
    const expected = this.subscriptionAmounts.get(subscriptionId);
    if (!expected) throw new Error("Unknown stub subscription");
    return { id: paymentId, amountMinor: expected.amountMinor, currency: expected.currency, status: "captured", method: "upi", orderId: null, invoiceId: null, subscriptionId, notes: null, captured: true, paidAt: new Date(), raw: { testBoundary: true } };
  }

  async fetchInvoice(providerInvoiceId: string): Promise<ProviderInvoiceSnapshot> {
    const entry = Array.from(this.invoiceBackedPayments.entries()).find(([, value]) => value.providerInvoiceId === providerInvoiceId);
    if (!entry) throw new Error("Unknown stub invoice");
    const [paymentId, invoiceBacked] = entry;
    const amountMinor = invoiceBacked.invoiceAmountMinor === undefined ? invoiceBacked.amountMinor : invoiceBacked.invoiceAmountMinor;
    const amountPaidMinor = invoiceBacked.invoiceAmountPaidMinor === undefined ? invoiceBacked.amountMinor : invoiceBacked.invoiceAmountPaidMinor;
    return {
      id: providerInvoiceId,
      status: invoiceBacked.invoiceStatus ?? "paid",
      amountMinor,
      amountPaidMinor,
      currency: invoiceBacked.currency,
      orderId: invoiceBacked.invoiceOrderId ?? invoiceBacked.providerOrderId,
      paymentId: invoiceBacked.invoicePaymentId ?? paymentId,
      subscriptionId: invoiceBacked.invoiceSubscriptionId === undefined ? invoiceBacked.providerSubscriptionId : invoiceBacked.invoiceSubscriptionId,
      notes: [],
      raw: { testBoundary: true }
    };
  }

  seedInvoiceBackedPayment(input: {
    providerSubscriptionId: string;
    providerPaymentId: string;
    providerInvoiceId: string;
    providerOrderId: string;
    checkoutId: string;
    amountMinor: number;
    currency: string;
    wrongPaymentSubscriptionId?: string | null;
    invoiceSubscriptionId?: string | null;
    invoicePaymentId?: string | null;
    invoiceOrderId?: string | null;
    invoiceStatus?: string;
    invoiceAmountMinor?: number | null;
    invoiceAmountPaidMinor?: number | null;
  }) {
    this.invoiceBackedPayments.set(input.providerPaymentId, input);
  }

  async fetchSubscription(providerSubscriptionId: string): Promise<ProviderSubscriptionSnapshot> {
    const providerPlanId = this.subscriptionPlans.get(providerSubscriptionId) ?? null;
    if (!providerPlanId && !this.subscriptionAmounts.has(providerSubscriptionId)) throw new Error("Unknown stub subscription");
    const scheduledPlan = this.scheduledPlans.get(providerSubscriptionId);
    const status = this.subscriptionStatuses.get(providerSubscriptionId) ?? "active";
    return { id: providerSubscriptionId, providerPlanId: scheduledPlan ?? providerPlanId, status, paymentMethodFamily: "card", currentStart: new Date(), currentEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), endedAt: status === "cancelled" ? new Date() : null, hasScheduledChanges: Boolean(scheduledPlan), changeScheduledAt: scheduledPlan ? new Date(Date.now() + 60_000) : null, shortUrl: null, raw: { testBoundary: true } };
  }

  async fetchLatestSubscriptionPayment(providerSubscriptionId: string): Promise<ProviderSubscriptionPayment | null> {
    const paymentId = this.latestPaymentBySubscription.get(providerSubscriptionId);
    if (!paymentId) return null;
    const expected = this.subscriptionAmounts.get(providerSubscriptionId);
    return { paymentId, providerInvoiceId: `inv_stub_${paymentId.replace(/^pay_stub_/, "")}`, paidAt: new Date(), amountMinor: expected?.amountMinor ?? null, currency: expected?.currency ?? null };
  }

  async preparePaymentRecoveryCheckout(providerSubscriptionId: string): Promise<ProviderPaymentRecoveryCheckout> {
    if (!this.subscriptionAmounts.has(providerSubscriptionId) && !this.subscriptionPlans.has(providerSubscriptionId)) throw new Error("Unknown stub subscription");
    return { provider: this.name, providerSubscriptionId, mode: "CHECKOUT", publicKey: "rzp_test_stub", subscriptionCardChange: true, hostedUrl: null };
  }

  verifyWebhook(_rawBody: Buffer, signature: string): boolean { return signature === "stub-valid-webhook-signature"; }
  parseWebhook(rawBody: Buffer): ParsedProviderWebhook {
    const payload = JSON.parse(rawBody.toString("utf8")) as Record<string, unknown>;
    return { providerEventId: String(payload.id ?? `evt_stub_${randomUUID()}`), eventType: String(payload.event ?? "subscription.charged"), providerSubscriptionId: typeof payload.subscriptionId === "string" ? payload.subscriptionId : null, providerPaymentId: typeof payload.paymentId === "string" ? payload.paymentId : null, providerInvoiceId: typeof payload.invoiceId === "string" ? payload.invoiceId : null, payload };
  }

  subscriptionUpdateCapability(paymentMethodFamily?: string | null): SubscriptionUpdateCapability {
    const normalized = paymentMethodFamily?.toUpperCase();
    return normalized === "UPI" || normalized === "UPI_AUTOPAY" || normalized === "EMANDATE" ? "REPLACEMENT_AUTH_REQUIRED" : "IN_PLACE";
  }

  async updateSubscriptionPlan(providerSubscriptionId: string, providerPlanId: string, schedule: SubscriptionUpdateSchedule): Promise<ProviderSubscriptionUpdateResult> {
    if (schedule === "cycle_end") this.scheduledPlans.set(providerSubscriptionId, providerPlanId);
    else { this.subscriptionPlans.set(providerSubscriptionId, providerPlanId); this.scheduledPlans.delete(providerSubscriptionId); }
    this.subscriptionStatuses.set(providerSubscriptionId, "active");
    return { providerSubscriptionId, providerPlanId, status: "active", hasScheduledChanges: schedule === "cycle_end", changeScheduledAt: schedule === "cycle_end" ? new Date(Date.now() + 60_000) : null };
  }

  async cancelScheduledUpdate(providerSubscriptionId: string): Promise<void> { this.scheduledPlans.delete(providerSubscriptionId); }
  async cancelSubscription(providerSubscriptionId: string, cancelAtPeriodEnd: boolean): Promise<void> { if (!cancelAtPeriodEnd) this.subscriptionStatuses.set(providerSubscriptionId, "cancelled"); }
}
