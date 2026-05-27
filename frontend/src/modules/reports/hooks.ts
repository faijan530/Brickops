"use client";

import { useQuery } from "@tanstack/react-query";
import { reportsApi, ReportParams } from "./api";

const q = { staleTime: 30_000, refetchOnReconnect: true, refetchOnWindowFocus: false, retry: 1 } as const;

export const useProductionReport = (params: ReportParams, enabled = true) =>
  useQuery({ queryKey: ["reports", "production", JSON.stringify(params)], queryFn: () => reportsApi.production(params), enabled, ...q });
export const useInventoryReport = (params?: Omit<ReportParams, "dateFrom" | "dateTo">, enabled = true) =>
  useQuery({ queryKey: ["reports", "inventory", JSON.stringify(params ?? {})], queryFn: () => reportsApi.inventory(params), enabled, ...q });
export const useSalesReport = (params: ReportParams, enabled = true) =>
  useQuery({ queryKey: ["reports", "sales", JSON.stringify(params)], queryFn: () => reportsApi.sales(params), enabled, ...q });
export const useFinancialReport = (enabled = true) =>
  useQuery({ queryKey: ["reports", "financial"], queryFn: () => reportsApi.financial(), enabled, ...q });
export const useExpensesReport = (params: ReportParams, enabled = true) =>
  useQuery({ queryKey: ["reports", "expenses", JSON.stringify(params)], queryFn: () => reportsApi.expenses(params), enabled, ...q });

