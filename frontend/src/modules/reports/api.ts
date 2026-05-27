import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export type ReportParams = { plantId?: string; dateFrom?: string; dateTo?: string; page?: number; pageSize?: number };

export const reportsApi = {
  production: async (params: ReportParams) => (await apiClient.get<ApiResponse<any>>("/reports/production", { params })).data.data,
  inventory: async (params?: Omit<ReportParams, "dateFrom" | "dateTo">) => (await apiClient.get<ApiResponse<any>>("/reports/inventory", { params })).data.data,
  sales: async (params: ReportParams) => (await apiClient.get<ApiResponse<any>>("/reports/sales", { params })).data.data,
  financial: async () => (await apiClient.get<ApiResponse<any>>("/reports/financial")).data.data,
  expenses: async (params: ReportParams) => (await apiClient.get<ApiResponse<any>>("/reports/expenses", { params })).data.data,
  exportPdf: async (params: { reportType: "production" | "inventory" | "sales" | "financial" | "expenses"; plantId?: string; dateFrom?: string; dateTo?: string }) =>
    apiClient.get("/reports/export/pdf", { params, responseType: "blob" })
};

