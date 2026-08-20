import { platformAdminClient } from "@/services/api/platform-admin-client";
import type { ApiResponse } from "@/types/api";

export type SaasPlanPublicFeatures = {
  planId: string;
  features: string[];
};

export const getSaasPlanPublicFeatures = async (planId: string) =>
  (await platformAdminClient.get<ApiResponse<SaasPlanPublicFeatures>>(`/platform-admin/plans/${planId}/public-features`)).data.data;

export const setSaasPlanPublicFeatures = async (planId: string, features: string[], reason: string) =>
  (await platformAdminClient.put<ApiResponse<SaasPlanPublicFeatures>>(`/platform-admin/plans/${planId}/public-features`, { features, reason })).data.data;
