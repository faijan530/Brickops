import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export type DashboardSummaryDto = {
  todayProduction: { quantity: number; count: number };
  todaySales: { amount: number; count: number; dueAmount: number };
  customerOutstanding: number;
  vendorPayable: number;
  expenseSummary: { todayAmount: number; todayCount: number };
  lowStockAlerts: number;
  openAlerts: number;
  generatedAt: string;
};

export type DashboardAlertDto = {
  id: string;
  alertType: string;
  message: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  isResolved: boolean;
  createdAt: string;
  plant?: { id: string; name: string } | null;
};

export const dashboardApi = {
  getSummary: async (params?: { plantId?: string }) =>
    (await apiClient.get<ApiResponse<DashboardSummaryDto>>("/dashboard/summary", { params })).data.data,
  getAlerts: async (params?: { plantId?: string; unresolvedOnly?: boolean }) =>
    (await apiClient.get<ApiResponse<{ rows: DashboardAlertDto[]; total: number; generatedAt: string }>>("/dashboard/alerts", { params })).data.data
};

