import { platformAdminClient } from "@/services/api/platform-admin-client";
import type { ApiResponse } from "@/types/api";

export type TenantBusinessResetPreview = {
  tenantId: string;
  businessName: string;
  currentStatus: "ACTIVE" | "INACTIVE";
  scope: "FULL_BUSINESS_RESET";
  rowCountManifest: Record<string, number> & { total: number };
  subscription: {
    id: string;
    status: string;
    trialStartedAt?: string | null;
    trialEndsAt?: string | null;
    currentPeriodStart?: string | null;
    currentPeriodEnd?: string | null;
    plan: { code: string; name: string };
  } | null;
  preserved: string[];
  destructive: true;
};

export type TenantBusinessResetJob = {
  id: string;
  tenantId: string;
  scope: "FULL_BUSINESS_RESET";
  status: "PREVIEWED" | "RUNNING" | "COMPLETED" | "FAILED";
  reason: string;
  idempotencyKey: string;
  rowCountManifest: Record<string, number> & { total: number };
  errorCode?: string | null;
  requestedAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  failedAt?: string | null;
};

export const getTenantBusinessResetPreview = async (tenantId: string) =>
  (await platformAdminClient.get<ApiResponse<TenantBusinessResetPreview>>(`/platform-admin/tenants/${tenantId}/business-reset/preview`)).data.data;

export const resetTenantBusinessData = async (
  tenantId: string,
  input: { reason: string; confirmBusinessName: string; confirmationText: "RESET"; idempotencyKey: string }
) => (await platformAdminClient.post<ApiResponse<TenantBusinessResetJob>>(`/platform-admin/tenants/${tenantId}/business-reset`, input)).data.data;
