import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export type AlertDto = {
  id: string;
  alertType: string;
  message: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  isResolved: boolean;
  createdAt: string;
  plant?: { id: string; name: string } | null;
};

export const alertsApi = {
  list: async (params?: { plantId?: string; unresolvedOnly?: boolean; page?: number; pageSize?: number }) =>
    (await apiClient.get<ApiResponse<{ rows: AlertDto[]; total: number; page: number; pageSize: number }>>("/alerts", { params })).data.data,
  resolve: async (id: string) => (await apiClient.patch<ApiResponse<AlertDto>>(`/alerts/${id}/resolve`, {})).data.data
};

