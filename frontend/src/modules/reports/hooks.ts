"use client";

import { useQuery } from "@tanstack/react-query";
import type { AppClientError } from "@/utils/error";
import { reportsApi, ReportParams, ReportType } from "./api";

const q = {
  staleTime: 30_000,
  refetchOnReconnect: true,
  refetchOnWindowFocus: false,
  retry: (failureCount: number, error: unknown) => {
    const statusCode = (error as Partial<AppClientError> | undefined)?.statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) return false;
    return failureCount < 1;
  }
} as const;

export const useReport = (reportType: ReportType, params: ReportParams, enabled = true) =>
  useQuery({ queryKey: ["reports", reportType, JSON.stringify(params)], queryFn: () => reportsApi.get(reportType, params), enabled, ...q });

export const useProductionReport = (params: ReportParams, enabled = true) =>
  useQuery({ queryKey: ["reports", "production", JSON.stringify(params)], queryFn: () => reportsApi.production(params), enabled, ...q });
export const useInventoryReport = (params?: Omit<ReportParams, "dateFrom" | "dateTo">, enabled = true) =>
  useQuery({ queryKey: ["reports", "inventory", JSON.stringify(params ?? {})], queryFn: () => reportsApi.inventory(params), enabled, ...q });
export const useSalesReport = (params: ReportParams, enabled = true) =>
  useQuery({ queryKey: ["reports", "sales", JSON.stringify(params)], queryFn: () => reportsApi.sales(params), enabled, ...q });
export const useFinancialReport = (enabled = true, params?: Pick<ReportParams, "plantId">) =>
  useQuery({ queryKey: ["reports", "financial", JSON.stringify(params ?? {})], queryFn: () => reportsApi.financial(params), enabled, ...q });
export const useExpensesReport = (params: ReportParams, enabled = true) =>
  useQuery({ queryKey: ["reports", "expenses", JSON.stringify(params)], queryFn: () => reportsApi.expenses(params), enabled, ...q });
