import { platformAdminClient } from "@/services/api/platform-admin-client";
import type { ApiResponse } from "@/types/api";
import type { PlatformAdminIdentity } from "@/store/platform-admin.store";

export type PlatformLoginResponse = {
  mfaRequired: boolean;
  challengeToken?: string;
  accessToken?: string;
  refreshToken?: string;
  sessionId?: string;
  admin?: PlatformAdminIdentity;
};

export type PlatformDashboard = {
  tenants: { total: number; active: number; inactive: number };
  subscriptions: Record<string, number>;
  trialsExpiringIn7Days: number;
  confirmedRevenueThisMonth: number;
  confirmedPaymentsThisMonth: number;
  revenueBreakdown: { selfServe: number; selfServePayments: number; exceptionalManual: number; exceptionalManualPayments: number };
  billingHealth: { pendingCheckouts: number; openPlanChanges: number; failedWebhookEvents: number; failedReconciliations24h: number; activeProviderSubscriptions: number };
  activePlans: number;
  generatedAt: string;
};

export type SaasPriceVersion = {
  id: string;
  planId: string;
  version: number;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
  amount: number;
  currency: string;
  taxBehavior: string;
  validFrom: string;
  validTo: string | null;
  isDefault: boolean;
  provider: string | null;
  providerPlanId: string | null;
  createdAt: string;
};

export type SaasPlan = {
  id: string;
  code: string;
  name: string;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
  price: number;
  currency: string;
  trialDays: number;
  maxPlants: number | null;
  maxUsers: number | null;
  features: Record<string, boolean>;
  status: "ACTIVE" | "INACTIVE";
  isPublic: boolean;
  sortOrder: number;
  editable: boolean;
  pricingEditable: boolean;
  statusEditable: boolean;
  subscriptionCount: number;
  priceVersionCount: number;
  providerMappedPriceCount: number;
  checkoutCount: number;
  changeRequestCount: number;
  deletable: boolean;
  prices: SaasPriceVersion[];
};

export type PlatformTenantRow = {
  id: string;
  businessName: string;
  businessType?: string | null;
  gstin?: string | null;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
  plants?: string[];
  owner: { fullName: string; email?: string | null; mobile: string } | null;
  subscription: {
    status: string;
    effectiveStatus: string;
    trialEndsAt?: string | null;
    currentPeriodEnd?: string | null;
    plan: { id: string; code: string; name: string };
  } | null;
  _count: { plants: number; users: number };
};

export type TenantLifecycleStatus = "ACTIVE" | "SUSPENDED" | "DELETION_SCHEDULED" | "PERMANENTLY_DELETED";

export type TenantLifecycle = {
  tenantId: string;
  lifecycleStatus: TenantLifecycleStatus;
  deletionScheduledAt?: string | null;
  deletionEffectiveAt?: string | null;
  deletedAt?: string | null;
  previousLifecycleStatus?: "ACTIVE" | "SUSPENDED";
  recoveryDays: number;
  identifiersReleased?: boolean;
  alreadyFinalized?: boolean;
};

export type PublicLeadStatus = "NEW" | "CONTACTED" | "QUALIFIED" | "CONVERTED" | "CLOSED";

export type PlatformLeadRow = {
  id: string;
  name: string;
  mobile: string;
  businessName: string | null;
  cityDistrict: string | null;
  state: string | null;
  numberOfPlants: number | null;
  message: string | null;
  status: PublicLeadStatus;
  sourcePage: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  referrer: string | null;
  consent: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PlatformLeadList = {
  rows: PlatformLeadRow[];
  total: number;
  page: number;
  pageSize: number;
  summary: Record<PublicLeadStatus, number>;
};

export type PasswordRecoveryStatus = "PENDING" | "VERIFIED" | "CODE_ISSUED" | "COMPLETED" | "REJECTED" | "EXPIRED" | "CANCELLED";
export type PasswordRecoveryShareChannel = "CALL" | "MANUAL_SMS" | "MANUAL_WHATSAPP" | "OTHER";

export type PasswordRecoveryRequestRow = {
  id: string;
  userId: string;
  tenantId: string | null;
  status: PasswordRecoveryStatus;
  method: "ADMIN_ASSISTED" | "SMS_OTP" | "EMAIL_OTP";
  requestedAt: string;
  reviewedByAdminId: string | null;
  reviewedAt: string | null;
  verificationNote: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  fullName: string;
  mobile: string;
  email: string | null;
  businessName: string;
  challengeId: string | null;
  challengeExpiresAt: string | null;
  challengeSharedAt: string | null;
  challengeAttemptCount: number | null;
  challengeMaxAttempts: number | null;
};

export type PasswordRecoveryList = {
  rows: PasswordRecoveryRequestRow[];
  total: number;
  page: number;
  pageSize: number;
};

export const platformLogin = async (input: { email: string; password: string }) =>
  (await platformAdminClient.post<ApiResponse<PlatformLoginResponse>>("/platform-admin/auth/login", input)).data.data;

export const platformVerifyMfa = async (input: { challengeToken: string; code: string }) =>
  (await platformAdminClient.post<ApiResponse<Required<Pick<PlatformLoginResponse, "accessToken" | "refreshToken" | "sessionId" | "admin">>>>("/platform-admin/auth/mfa/verify", input)).data.data;

export const platformLogout = async () => platformAdminClient.post("/platform-admin/auth/logout");
export const getPlatformDashboard = async () => (await platformAdminClient.get<ApiResponse<PlatformDashboard>>("/platform-admin/dashboard")).data.data;

export const getPlatformTenants = async (params: Record<string, string | number | undefined>) =>
  (await platformAdminClient.get<ApiResponse<{ rows: PlatformTenantRow[]; total: number; page: number; pageSize: number }>>("/platform-admin/tenants", { params })).data.data;

export const getPlatformTenant = async (tenantId: string) => {
  const data = (await platformAdminClient.get<ApiResponse<any>>(`/platform-admin/tenants/${tenantId}`)).data.data;
  if (data?.subscription?.effectiveStatus) data.subscription.status = data.subscription.effectiveStatus;
  return data;
};

export const getTenantLifecycle = async (tenantId: string) =>
  (await platformAdminClient.get<ApiResponse<TenantLifecycle>>(`/platform-admin/tenants/${tenantId}/lifecycle`)).data.data;

export const suspendTenant = async (tenantId: string, reason: string) =>
  (await platformAdminClient.post<ApiResponse<TenantLifecycle>>(`/platform-admin/tenants/${tenantId}/suspend`, { reason })).data.data;

export const reactivateTenant = async (tenantId: string, reason: string) =>
  (await platformAdminClient.post<ApiResponse<TenantLifecycle>>(`/platform-admin/tenants/${tenantId}/reactivate`, { reason })).data.data;

export const scheduleTenantDeletion = async (tenantId: string, input: { reason: string; confirmBusinessName: string }) =>
  (await platformAdminClient.post<ApiResponse<TenantLifecycle>>(`/platform-admin/tenants/${tenantId}/deletion-schedule`, input)).data.data;

export const cancelTenantDeletion = async (tenantId: string, reason: string) =>
  (await platformAdminClient.post<ApiResponse<TenantLifecycle>>(`/platform-admin/tenants/${tenantId}/deletion-cancel`, { reason })).data.data;

export const finalizeTenantDeletion = async (tenantId: string, input: { reason: string; confirmBusinessName: string }) =>
  (await platformAdminClient.post<ApiResponse<TenantLifecycle>>(`/platform-admin/tenants/${tenantId}/deletion-finalize`, input)).data.data;

export const getPlatformLeads = async (params: Record<string, string | number | undefined>) =>
  (await platformAdminClient.get<ApiResponse<PlatformLeadList>>("/platform-admin/leads", { params })).data.data;

export const updatePlatformLeadStatus = async (leadId: string, status: PublicLeadStatus, reason?: string) =>
  (await platformAdminClient.patch<ApiResponse<PlatformLeadRow>>(`/platform-admin/leads/${leadId}/status`, { status, ...(reason ? { reason } : {}) })).data.data;

export const getPasswordRecoveryRequests = async (params: { page?: number; pageSize?: number; status?: PasswordRecoveryStatus }) =>
  (await platformAdminClient.get<ApiResponse<PasswordRecoveryList>>("/platform-admin/password-recovery-requests", { params })).data.data;

export const getPasswordRecoveryRequest = async (requestId: string) =>
  (await platformAdminClient.get<ApiResponse<PasswordRecoveryRequestRow>>(`/platform-admin/password-recovery-requests/${requestId}`)).data.data;

export const verifyPasswordRecoveryRequest = async (requestId: string, verificationNote?: string) =>
  (await platformAdminClient.post<ApiResponse<PasswordRecoveryRequestRow>>(`/platform-admin/password-recovery-requests/${requestId}/verify`, {
    verificationConfirmed: true,
    ...(verificationNote ? { verificationNote } : {})
  })).data.data;

export const generatePasswordRecoveryCode = async (requestId: string) =>
  (await platformAdminClient.post<ApiResponse<{ temporaryRecoveryCode: string; challengeId: string; expiresAt: string }>>(`/platform-admin/password-recovery-requests/${requestId}/generate-code`, { expiryHours: 24 })).data.data;

export const recordPasswordRecoveryShare = async (requestId: string, challengeId: string, channel: PasswordRecoveryShareChannel) =>
  (await platformAdminClient.post<ApiResponse<PasswordRecoveryRequestRow>>(`/platform-admin/password-recovery-requests/${requestId}/record-share`, { channel, challengeId })).data.data;

export const rejectPasswordRecoveryRequest = async (requestId: string, reason: string) =>
  (await platformAdminClient.post<ApiResponse<PasswordRecoveryRequestRow>>(`/platform-admin/password-recovery-requests/${requestId}/reject`, { reason })).data.data;

export const cancelPasswordRecoveryRequest = async (requestId: string, reason: string) =>
  (await platformAdminClient.post<ApiResponse<PasswordRecoveryRequestRow>>(`/platform-admin/password-recovery-requests/${requestId}/cancel`, { reason })).data.data;

export const getSaasPlans = async (params?: Record<string, string | boolean | undefined>) =>
  (await platformAdminClient.get<ApiResponse<SaasPlan[]>>("/platform-admin/plans", { params })).data.data;

export const createSaasPlan = async (input: {
  code: string;
  name: string;
  billingCycle: SaasPlan["billingCycle"];
  price: number;
  currency: string;
  trialDays: number;
  maxPlants: number | null;
  maxUsers: number | null;
  features: Record<string, boolean>;
  isPublic: boolean;
  sortOrder: number;
  reason?: string;
}) => (await platformAdminClient.post<ApiResponse<SaasPlan>>("/platform-admin/plans", input)).data.data;

export const updateSaasPlan = async (planId: string, input: {
  name?: string;
  trialDays?: number;
  maxPlants?: number | null;
  maxUsers?: number | null;
  features?: Record<string, boolean>;
  isPublic?: boolean;
  sortOrder?: number;
  reason?: string;
}) => (await platformAdminClient.patch<ApiResponse<SaasPlan>>(`/platform-admin/plans/${planId}`, input)).data.data;

export const createSaasPriceVersion = async (planId: string, input: {
  billingCycle: SaasPriceVersion["billingCycle"];
  amount: number;
  currency: string;
  reason: string;
}) => (await platformAdminClient.post<ApiResponse<SaasPriceVersion>>(`/platform-admin/plans/${planId}/prices`, input)).data.data;

export const setSaasPlanStatus = async (planId: string, active: boolean, reason: string) =>
  (await platformAdminClient.post<ApiResponse<SaasPlan>>(`/platform-admin/plans/${planId}/${active ? "activate" : "deactivate"}`, { reason })).data.data;

export const deleteSaasPlan = async (planId: string, reason: string) =>
  (await platformAdminClient.delete<ApiResponse<{ id: string; code: string; deleted: true }>>(`/platform-admin/plans/${planId}`, { data: { reason } })).data.data;

export const getAdminSubscription = async (tenantId: string) =>
  (await platformAdminClient.get<ApiResponse<any>>(`/platform-admin/tenants/${tenantId}/subscription`)).data.data;

export const subscriptionAction = async (tenantId: string, action: "activate" | "renew" | "extend-trial" | "suspend" | "reactivate" | "cancel", input: Record<string, unknown>) =>
  (await platformAdminClient.post<ApiResponse<any>>(`/platform-admin/tenants/${tenantId}/subscription/${action}`, input)).data.data;

export const getSubscriptionPayments = async (tenantId: string) =>
  (await platformAdminClient.get<ApiResponse<any>>(`/platform-admin/tenants/${tenantId}/payments`)).data.data;

export const recordSubscriptionPayment = async (tenantId: string, input: Record<string, unknown>) =>
  (await platformAdminClient.post<ApiResponse<any>>(`/platform-admin/tenants/${tenantId}/payments`, input)).data.data;

export const reverseSubscriptionPayment = async (tenantId: string, paymentId: string, input: { reason: string; idempotencyKey: string }) =>
  (await platformAdminClient.post<ApiResponse<any>>(`/platform-admin/tenants/${tenantId}/payments/${paymentId}/reverse`, input)).data.data;
