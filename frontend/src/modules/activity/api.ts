import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export type ActivityCategory =
  | "PRODUCTION"
  | "SALES"
  | "PURCHASES"
  | "EXPENSES"
  | "PAYMENTS"
  | "INVENTORY"
  | "LABOUR"
  | "PLANT"
  | "STAFF";

export type ActivityRowDto = {
  id: string;
  occurredAt: string;
  action: string;
  category: ActivityCategory;
  title: string;
  detail?: string | null;
  href: string;
  plant: { id: string; name: string } | null;
  actor: { id: string; name: string } | null;
  entityType: string;
  entityId: string | null;
};

export type ActivityActorDto = { id: string; fullName: string };

export type ActivityListParams = {
  plantId?: string;
  actorUserId?: string;
  category?: ActivityCategory;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
};

export type ActivityListDto = {
  rows: ActivityRowDto[];
  total: number;
  page: number;
  pageSize: number;
  generatedAt: string;
};

const activityRequestParams = (params?: ActivityListParams) => {
  if (!params) return undefined;
  const { actorUserId, ...rest } = params;
  return { ...rest, ...(actorUserId ? { userId: actorUserId } : {}) };
};

export const listActivity = async (params?: ActivityListParams) => {
  const response = await apiClient.get<ApiResponse<ActivityListDto>>("/activity", { params: activityRequestParams(params) });
  return response.data.data;
};

export const listActivityActors = async (plantId?: string) => {
  const response = await apiClient.get<ApiResponse<ActivityActorDto[]>>("/activity/actors", { params: plantId ? { plantId } : undefined });
  return response.data.data;
};
