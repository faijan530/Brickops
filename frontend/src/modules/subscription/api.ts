import { apiClient } from "@/services/api/client";
import type { ApiResponse } from "@/types/api";

export type TenantSubscriptionView = {
  id: string;
  status: string;
  effectiveStatus: string;
  trialEndsAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  graceEndsAt: string | null;
  cancelAtPeriodEnd: boolean;
  plan: {
    id: string;
    code: string;
    name: string;
    billingCycle: string;
    price: number;
    currency: string;
    maxPlants: number | null;
    maxUsers: number | null;
    features: Record<string, boolean>;
  };
};

export const getMySubscription = async () => (await apiClient.get<ApiResponse<TenantSubscriptionView>>("/subscription/me")).data.data;
export const getPublicPlans = async () => (await apiClient.get<ApiResponse<any[]>>("/subscription/plans/public")).data.data;
