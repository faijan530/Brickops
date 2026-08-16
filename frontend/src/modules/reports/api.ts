import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export type ReportType =
  | "production"
  | "inventory"
  | "sales"
  | "financial"
  | "expenses"
  | "customers"
  | "vendors"
  | "labour"
  | "cashiers"
  | "purchases"
  | "collections"
  | "vendor-payments";

export type ReportParams = { plantId?: string; dateFrom?: string; dateTo?: string; page?: number; pageSize?: number };

const reportPath: Record<ReportType, string> = {
  production: "/reports/production",
  inventory: "/reports/inventory",
  sales: "/reports/sales",
  financial: "/reports/financial",
  expenses: "/reports/expenses",
  customers: "/reports/customers",
  vendors: "/reports/vendors",
  labour: "/reports/labour",
  cashiers: "/reports/cashiers",
  purchases: "/reports/purchases",
  collections: "/reports/collections",
  "vendor-payments": "/reports/vendor-payments"
};

export const reportsApi = {
  get: async (reportType: ReportType, params?: ReportParams) =>
    (await apiClient.get<ApiResponse<any>>(reportPath[reportType], { params })).data.data,
  production: async (params: ReportParams) => (await apiClient.get<ApiResponse<any>>("/reports/production", { params })).data.data,
  inventory: async (params?: Omit<ReportParams, "dateFrom" | "dateTo">) => (await apiClient.get<ApiResponse<any>>("/reports/inventory", { params })).data.data,
  sales: async (params: ReportParams) => (await apiClient.get<ApiResponse<any>>("/reports/sales", { params })).data.data,
  financial: async (params?: Pick<ReportParams, "plantId">) => (await apiClient.get<ApiResponse<any>>("/reports/financial", { params })).data.data,
  expenses: async (params: ReportParams) => (await apiClient.get<ApiResponse<any>>("/reports/expenses", { params })).data.data,
  customers: async (params?: Pick<ReportParams, "plantId" | "page" | "pageSize">) => (await apiClient.get<ApiResponse<any>>("/reports/customers", { params })).data.data,
  vendors: async (params?: Pick<ReportParams, "plantId" | "page" | "pageSize">) => (await apiClient.get<ApiResponse<any>>("/reports/vendors", { params })).data.data,
  labour: async (params: ReportParams) => (await apiClient.get<ApiResponse<any>>("/reports/labour", { params })).data.data,
  cashiers: async (params: ReportParams) => (await apiClient.get<ApiResponse<any>>("/reports/cashiers", { params })).data.data,
  purchases: async (params: ReportParams) => (await apiClient.get<ApiResponse<any>>("/reports/purchases", { params })).data.data,
  collections: async (params: ReportParams) => (await apiClient.get<ApiResponse<any>>("/reports/collections", { params })).data.data,
  vendorPayments: async (params: ReportParams) => (await apiClient.get<ApiResponse<any>>("/reports/vendor-payments", { params })).data.data,
  exportPdf: async (params: { reportType: ReportType; plantId?: string; dateFrom?: string; dateTo?: string }) =>
    apiClient.get("/reports/export/pdf", { params, responseType: "blob" })
};
