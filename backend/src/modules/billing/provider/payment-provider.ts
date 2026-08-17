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
  subscriptionId?: string | null;
  captured?: boolean | null;
  paidAt?: Date | null;
  raw?: Record<string, unknown>;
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
