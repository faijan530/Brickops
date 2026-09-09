export type BillingCycle = "MONTHLY" | "YEARLY" | "CUSTOM";

export type ProviderPrice = {
  priceVersionId: string;
  planCode: string;
  planName: string;
  billingCycle: BillingCycle;
  amountMinor: number;
  currency: string;
  providerPlanId?: string | null;
};

export type ProviderSubscriptionCreateInput = {
  checkoutId: string;
  tenantId: string;
  billingName: string;
  billingEmail?: string | null;
  billingMobile: string;
  price: ProviderPrice;
};

export type ProviderSubscriptionResult = {
  provider: string;
  providerSubscriptionId: string;
  providerPlanId: string;
  publicKey: string;
  amountMinor: number;
  currency: string;
  status: string;
};

export type ProviderCheckoutVerification = {
  providerSubscriptionId: string;
  providerPaymentId: string;
  providerSignature: string;
};

export type ProviderPaymentSnapshot = {
  id: string;
  amountMinor: number;
  currency: string;
  status: string;
  method?: string | null;
  orderId?: string | null;
  invoiceId?: string | null;
  subscriptionId?: string | null;
  notes?: Record<string, unknown> | unknown[] | null;
  captured?: boolean | null;
  paidAt?: Date | null;
  raw?: Record<string, unknown>;
};

export type ProviderInvoiceSnapshot = {
  id: string;
  status: string;
  amountMinor: number | null;
  amountPaidMinor: number | null;
  currency: string | null;
  orderId: string | null;
  paymentId: string | null;
  subscriptionId: string | null;
  notes?: Record<string, unknown> | unknown[] | null;
  raw?: Record<string, unknown>;
};

export type ProviderSubscriptionSnapshot = {
  id: string;
  providerPlanId: string | null;
  status: "created" | "authenticated" | "active" | "pending" | "halted" | "cancelled" | "completed" | "expired" | string;
  paymentMethodFamily: string | null;
  currentStart: Date | null;
  currentEnd: Date | null;
  endedAt: Date | null;
  hasScheduledChanges: boolean;
  changeScheduledAt: Date | null;
  shortUrl: string | null;
  raw?: Record<string, unknown>;
};

export type ProviderSubscriptionPayment = {
  paymentId: string;
  providerInvoiceId: string | null;
  paidAt: Date | null;
  amountMinor: number | null;
  currency: string | null;
};

export type ProviderPaymentRecoveryCheckout = {
  provider: string;
  providerSubscriptionId: string;
  publicKey: string;
  subscriptionCardChange: boolean;
  mode?: "CHECKOUT" | "HOSTED_PAGE";
  hostedUrl?: string | null;
};

export type ParsedProviderWebhook = {
  providerEventId: string;
  eventType: string;
  providerSubscriptionId?: string | null;
  providerPaymentId?: string | null;
  providerInvoiceId?: string | null;
  payload: Record<string, unknown>;
};

export type SubscriptionUpdateCapability = "IN_PLACE" | "REPLACEMENT_AUTH_REQUIRED";
export type SubscriptionUpdateSchedule = "now" | "cycle_end";

export type ProviderSubscriptionUpdateResult = {
  providerSubscriptionId: string;
  providerPlanId: string;
  status: string;
  hasScheduledChanges: boolean;
  changeScheduledAt: Date | null;
};

export interface PaymentProvider {
  readonly name: string;
  ensurePrice(price: ProviderPrice): Promise<string>;
  createSubscription(input: ProviderSubscriptionCreateInput): Promise<ProviderSubscriptionResult>;
  verifyCheckout(input: ProviderCheckoutVerification): Promise<boolean>;
  fetchPayment(paymentId: string): Promise<ProviderPaymentSnapshot>;
  fetchInvoice(providerInvoiceId: string): Promise<ProviderInvoiceSnapshot>;
  fetchSubscription(providerSubscriptionId: string): Promise<ProviderSubscriptionSnapshot>;
  fetchLatestSubscriptionPayment(providerSubscriptionId: string): Promise<ProviderSubscriptionPayment | null>;
  preparePaymentRecoveryCheckout(providerSubscriptionId: string): Promise<ProviderPaymentRecoveryCheckout>;
  verifyWebhook(rawBody: Buffer, signature: string): boolean;
  parseWebhook(rawBody: Buffer): ParsedProviderWebhook;
  subscriptionUpdateCapability(paymentMethodFamily?: string | null): SubscriptionUpdateCapability;
  updateSubscriptionPlan(
    providerSubscriptionId: string,
    providerPlanId: string,
    schedule: SubscriptionUpdateSchedule
  ): Promise<ProviderSubscriptionUpdateResult>;
  cancelScheduledUpdate(providerSubscriptionId: string): Promise<void>;
  cancelSubscription(providerSubscriptionId: string, cancelAtPeriodEnd: boolean): Promise<void>;
}
