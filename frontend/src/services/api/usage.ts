import type { ApiResponse } from "@/types/api";
import { apiClient } from "./client";
import { platformAdminClient } from "./platform-admin-client";

export type PlanQuotaUsage = {
  code: string; label: string; measurementType: "GAUGE" | "PERIOD_COUNT"; resetPolicy: string;
  used: number; limit: number | null; remaining: number | null; percentage: number | null;
  state: "NORMAL" | "WARNING_80" | "WARNING_90" | "REACHED" | "UNLIMITED";
  enforcementEnabled: boolean; publicVisible: boolean; periodStart: string | null; periodEnd: string | null; resetsAt: string | null;
};
export type PlanUsage = {
  plan: { id: string; code: string; name: string };
  subscriptionStatus: string; billingCycle: string; trialEndsAt: string | null; currentPeriodEnd: string | null;
  features: Array<{ code: string; label: string }>;
  quotas: PlanQuotaUsage[]; pricingNote: string;
};
export type TenantUsageSummary = {
  period: string; activeDays: number; activeUsers: number; meaningfulActions: number; businessEntries: number;
  firstActivityAt: string | null; lastActivityAt: string | null; lastMeaningfulActivityAt: string | null;
  webActivityCount: number; androidActivityCount: number; modulesUsed: number;
  modules: Array<{ moduleCode: string; actions: number; lastUsedAt: string }>;
  planUsage: PlanUsage;
};
export type PlanUsageRuntime = {
  meteringEnabled: boolean;
  periodQuotaEnforcementEnabled: boolean;
  analyticsEnabled: boolean;
  tenantUsagePageEnabled: boolean;
  updatedAt?: string;
};

export async function fetchPlanUsage() { const response = await apiClient.get<ApiResponse<PlanUsage>>("/subscription/me/usage"); return response.data.data; }
export async function fetchTenantUsage(period = "30D") { const response = await apiClient.get<ApiResponse<TenantUsageSummary>>("/usage/me", { params: { period } }); return response.data.data; }
export async function fetchPlatformUsageOverview(period = "30D") { const response = await platformAdminClient.get<ApiResponse<any>>("/platform-admin/usage/overview", { params: { period } }); return response.data.data; }
export async function fetchPlatformTenantUsage(period = "30D", params: Record<string, string> = {}) { const response = await platformAdminClient.get<ApiResponse<any[]>>("/platform-admin/usage/tenants", { params: { period, ...params } }); return response.data.data; }
export async function fetchPlanDefinition(planId: string) {
  const [entitlements, quotas] = await Promise.all([
    platformAdminClient.get<ApiResponse<any>>(`/platform-admin/plans/${planId}/entitlements`),
    platformAdminClient.get<ApiResponse<any>>(`/platform-admin/plans/${planId}/quotas`)
  ]);
  return { entitlements: entitlements.data.data, quotas: quotas.data.data };
}
export async function savePlanEntitlements(planId: string, features: Record<string, boolean>, reason: string, confirmActiveSubscribers: boolean) {
  const response = await platformAdminClient.put<ApiResponse<any>>(`/platform-admin/plans/${planId}/entitlements`, { features, reason, confirmActiveSubscribers });
  return response.data.data;
}
export async function savePlanQuotas(planId: string, quotas: Array<{ quotaCode: string; limitValue: number | null; enforcementEnabled: boolean; publicVisible: boolean; sortOrder?: number }>, reason: string, confirmActiveSubscribers: boolean) {
  const response = await platformAdminClient.put<ApiResponse<any>>(`/platform-admin/plans/${planId}/quotas`, { quotas, reason, confirmActiveSubscribers });
  return response.data.data;
}
export async function validatePlanPublish(planId: string) { const response = await platformAdminClient.post<ApiResponse<any>>(`/platform-admin/plans/${planId}/publish-validation`, {}); return response.data.data; }
export async function fetchPlanPublicPreview(planId: string) { const response = await platformAdminClient.get<ApiResponse<any>>(`/platform-admin/plans/${planId}/public-preview`); return response.data.data; }
export async function fetchPlanUsageRuntime() { const response = await platformAdminClient.get<ApiResponse<PlanUsageRuntime>>("/platform-admin/plans/runtime"); return response.data.data; }
export async function savePlanUsageRuntime(runtime: PlanUsageRuntime, reason: string) {
  const response = await platformAdminClient.put<ApiResponse<PlanUsageRuntime>>("/platform-admin/plans/runtime", {
    meteringEnabled: runtime.meteringEnabled,
    periodQuotaEnforcementEnabled: runtime.periodQuotaEnforcementEnabled,
    analyticsEnabled: runtime.analyticsEnabled,
    tenantUsagePageEnabled: runtime.tenantUsagePageEnabled,
    reason
  });
  return response.data.data;
}
