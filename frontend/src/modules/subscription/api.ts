import { apiClient } from "@/services/api/client";
import type { ApiResponse } from "@/types/api";

export type TenantSubscriptionView = {
  id: string;
  status: string;
  effectiveStatus: string;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  graceEndsAt: string | null;
  cancelAtPeriodEnd: boolean;
  plan: { id: string; code: string; name: string; trialDays: number; billingCycle: string; price: number; currency: string; priceVersionId?: string | null; maxPlants: number | null; maxUsers: number | null; features: Record<string, boolean> };
  billingProvider: null | { provider: string; status: string; paymentMethodFamily: string | null; currentStart: string | null; currentEnd: string | null; cancelAtPeriodEnd: boolean; lastCheckedAt: string };
  paymentRecoveryRequired: boolean;
  pendingChange: null | { id: string; changeType: "UPGRADE" | "DOWNGRADE" | "CANCEL" | string; status: string; effectiveAt: string | null; toPriceVersionId: string | null; targetPlan: { id: string; code: string; name: string } };
};

export type PublicSubscriptionPlan = {
  id: string;
  code: string;
  name: string;
  trialDays: number;
  maxPlants: number | null;
  maxUsers: number | null;
  features: string[];
  sortOrder: number;
  isRecommended: boolean;
  ctaMode: "START_FREE" | "START_TRIAL" | "CHOOSE_PLAN" | "TALK_TO_SALES";
  annualSavingPercent: number;
  prices: Array<{ priceVersionId: string; version: number; billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM"; amount: number; currency: string; taxBehavior: string }>;
};

export type BillingAccount = { id: string; tenantId: string; billingName: string; billingEmail: string | null; billingMobile: string; gstin: string | null; addressLine1: string | null; addressLine2: string | null; city: string | null; state: string | null; stateCode: string | null; postalCode: string | null; country: string };
export type BillingAccountInput = Omit<BillingAccount, "id" | "tenantId" | "country">;
export type CheckoutView = { id: string; requestedPlanId: string; priceVersionId: string; billingCycle: "MONTHLY" | "YEARLY"; currency: string; subtotal: number; discountAmount: number; taxableAmount: number; taxAmount: number; totalDue: number; status: string; provider: string | null; providerSubscriptionId: string | null; expiresAt: string; completedAt: string | null };
export type CheckoutCreateResult = { checkout: CheckoutView; providerCheckout: null | { provider: string; providerSubscriptionId: string; publicKey: string; amountMinor: number; currency: string } };
export type BillingInvoice = { id: string; invoiceNumber: string; financialYear: string; checkoutSessionId: string | null; status: string; currency: string; subtotal: number; discountAmount: number; taxableAmount: number; cgstAmount: number; sgstAmount: number; igstAmount: number; totalTax: number; totalAmount: number; periodStart: string | null; periodEnd: string | null; issuedAt: string; paidAt: string | null };
export type BillingPayment = { id: string; paymentNumber: string; invoiceId: string | null; checkoutSessionId: string | null; amount: number; currency: string; paymentMethod: string | null; provider: string; providerPaymentId: string; status: string; paidAt: string | null; createdAt: string; receiptId: string | null; receiptNumber: string | null };
export type PlanChangePreview = { current: { planId: string; code: string; name: string; billingCycle: string; amount: number; currency: string; periodEnd: string | null; cancelAtPeriodEnd: boolean }; target: { planId: string; priceVersionId: string; code: string; name: string; billingCycle: string; amount: number; currency: string }; changeType: "UPGRADE" | "DOWNGRADE"; effectiveAt: string | null; providerReplacementRequired: boolean; providerUpdateCapability: "IN_PLACE" | "REPLACEMENT_AUTH_REQUIRED" | "NEW_SUBSCRIPTION"; commercialAdjustment: "NONE_AT_CYCLE_END" | "NONE_AT_PREVIEW"; confirmationReady: boolean; nextAction: string };
export type PlanChangeConfirmResult = { changeRequestId: string; status: "SCHEDULED"; changeType: "UPGRADE" | "DOWNGRADE"; effectiveAt: string; currentPlanRemainsActive: boolean; target: PlanChangePreview["target"] };
export type CancellationResult = { changeRequestId?: string; status: "SCHEDULED"; effectiveAt: string; currentPlanRemainsActive: boolean; accessAfterPeriod: "CANCELLED" };
export type PaymentRecoveryStartResult = { checkout: { provider: string; providerSubscriptionId: string; mode: "CHECKOUT" | "HOSTED_PAGE"; publicKey: string; subscriptionCardChange: boolean; hostedUrl: string | null }; providerStatus: string; internalStatus: string; message: string };

export const getMySubscription = async () => (await apiClient.get<ApiResponse<TenantSubscriptionView>>("/subscription/me")).data.data;
export const getPublicPlans = async () => (await apiClient.get<ApiResponse<PublicSubscriptionPlan[]>>("/subscription/plans/public")).data.data;
export const getBillingAccount = async () => (await apiClient.get<ApiResponse<BillingAccount>>("/subscription/billing-account")).data.data;
export const updateBillingAccount = async (input: BillingAccountInput) => (await apiClient.patch<ApiResponse<BillingAccount>>("/subscription/billing-account", input)).data.data;
export const createCheckout = async (input: { planCode: string; billingCycle: "MONTHLY" | "YEARLY"; idempotencyKey: string }) => (await apiClient.post<ApiResponse<CheckoutCreateResult>>("/subscription/checkout", input)).data.data;
export const getCheckoutStatus = async (checkoutId: string) => (await apiClient.get<ApiResponse<CheckoutView>>(`/subscription/checkout/${encodeURIComponent(checkoutId)}/status`)).data.data;
export const confirmCheckout = async (checkoutId: string, input: { providerSubscriptionId: string; providerPaymentId: string; providerSignature: string }) => (await apiClient.post<ApiResponse<any>>(`/subscription/checkout/${encodeURIComponent(checkoutId)}/confirm`, input)).data.data;
export const previewPlanChange = async (input: { planCode: string; billingCycle: "MONTHLY" | "YEARLY" }) => (await apiClient.post<ApiResponse<PlanChangePreview>>("/subscription/change/preview", input)).data.data;
export const confirmPlanChange = async (input: { planCode: string; billingCycle: "MONTHLY" | "YEARLY"; idempotencyKey: string }) => (await apiClient.post<ApiResponse<PlanChangeConfirmResult>>("/subscription/change/confirm", input)).data.data;
export const cancelScheduledPlanChange = async () => (await apiClient.post<ApiResponse<{ changeRequestId: string; status: "CANCELLED"; currentPlanRemainsActive: boolean }>>("/subscription/change/cancel-scheduled", {})).data.data;
export const scheduleCancellation = async (idempotencyKey: string) => (await apiClient.post<ApiResponse<CancellationResult>>("/subscription/cancel", { idempotencyKey })).data.data;
export const startPaymentRecovery = async (idempotencyKey: string) => (await apiClient.post<ApiResponse<PaymentRecoveryStartResult>>("/subscription/payment-method/change", { idempotencyKey })).data.data;
export const confirmPaymentRecovery = async (input: { providerSubscriptionId: string; providerPaymentId: string; providerSignature: string }) => (await apiClient.post<ApiResponse<any>>("/subscription/payment-method/change/confirm", input)).data.data;
export const reconcilePaymentRecovery = async () => (await apiClient.post<ApiResponse<any>>("/subscription/payment-method/change/reconcile", {})).data.data;
export const listBillingInvoices = async () => (await apiClient.get<ApiResponse<BillingInvoice[]>>("/subscription/invoices")).data.data;
export const listBillingPayments = async () => (await apiClient.get<ApiResponse<BillingPayment[]>>("/subscription/payments")).data.data;
export const getBillingReceipt = async (receiptId: string) => (await apiClient.get<ApiResponse<Record<string, unknown>>>(`/subscription/receipts/${encodeURIComponent(receiptId)}`)).data.data;
export const downloadBillingInvoicePdf = async (invoiceId: string) => (await apiClient.get<Blob>(`/subscription/invoices/${encodeURIComponent(invoiceId)}/pdf`, { responseType: "blob" })).data;
export const downloadBillingReceiptPdf = async (receiptId: string) => (await apiClient.get<Blob>(`/subscription/receipts/${encodeURIComponent(receiptId)}/pdf`, { responseType: "blob" })).data;
