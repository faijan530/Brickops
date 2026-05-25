"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { expenseApi, ExpenseLedgerListParams, ExpenseListParams, ExpenseReportParams } from "./api";
import { useExpenseStore } from "./store";
import { useAuthStore } from "@/store/auth.store";

const keys = {
  all: ["expenses"] as const,
  list: (params?: ExpenseListParams) => ["expenses", "list", JSON.stringify(params ?? {})] as const,
  detail: (id?: string) => ["expenses", "detail", id ?? "none"] as const,
  ledger: (params?: ExpenseLedgerListParams) => ["expenses", "ledger", JSON.stringify(params ?? {})] as const,
  dashboard: (params?: { plantId?: string; dateFrom?: string; dateTo?: string }) => ["expenses", "dashboard", JSON.stringify(params ?? {})] as const,
  dailyReport: (params?: ExpenseReportParams) => ["expenses", "reports", "daily", JSON.stringify(params ?? {})] as const,
  monthlyReport: (params?: ExpenseReportParams) => ["expenses", "reports", "monthly", JSON.stringify(params ?? {})] as const,
  plantWiseReport: (params?: ExpenseReportParams) => ["expenses", "reports", "plant-wise", JSON.stringify(params ?? {})] as const
};

const queryOptions = { staleTime: 30_000, refetchOnWindowFocus: false, refetchOnReconnect: true, retry: 1 } as const;

function userScopeKey() {
  const user = useAuthStore.getState().user;
  return user ? `${user.tenantId}:${user.id}` : "anonymous";
}

function reportScopeKey(mode: "daily" | "monthly" | "plant-wise", params?: ExpenseReportParams) {
  return `${userScopeKey()}:${mode}:${JSON.stringify(params ?? {})}`;
}

export function useExpenses(params?: ExpenseListParams) {
  const scopeKey = userScopeKey();
  const cached = useExpenseStore((s) => s.recentExpensesByScope[scopeKey]);
  const lastRecentSyncAt = useExpenseStore((s) => s.lastRecentSyncAtByScope[scopeKey] ?? null);
  const setRecentExpensesCache = useExpenseStore((s) => s.setRecentExpensesCache);
  const query = useQuery({ queryKey: keys.list(params), queryFn: () => expenseApi.listExpenses(params), ...queryOptions });

  useEffect(() => {
    if (query.data?.rows) setRecentExpensesCache(scopeKey, query.data.rows);
  }, [query.data, scopeKey, setRecentExpensesCache]);

  const cachedRows = cached ?? [];
  const data = query.data ?? (query.isError && cachedRows.length > 0 ? { rows: cachedRows, total: cachedRows.length, page: 1, pageSize: cachedRows.length } : undefined);
  return { ...query, data, isCachedFallback: query.isError && cachedRows.length > 0, lastRecentSyncAt };
}

export function useExpenseById(id?: string) {
  return useQuery({ queryKey: keys.detail(id), queryFn: () => expenseApi.getExpense(id!), enabled: Boolean(id), ...queryOptions });
}

export function useExpenseLedger(params?: ExpenseLedgerListParams) {
  return useQuery({ queryKey: keys.ledger(params), queryFn: () => expenseApi.getExpenseLedger(params), ...queryOptions });
}

export function useExpenseDashboard(params?: { plantId?: string; dateFrom?: string; dateTo?: string }) {
  const scopeKey = userScopeKey();
  const cached = useExpenseStore((s) => s.dashboardByScope[scopeKey]);
  const lastDashboardSyncAt = useExpenseStore((s) => s.lastDashboardSyncAtByScope[scopeKey] ?? null);
  const setDashboardCache = useExpenseStore((s) => s.setDashboardCache);
  const query = useQuery({ queryKey: keys.dashboard(params), queryFn: () => expenseApi.getExpenseDashboard(params), ...queryOptions });

  useEffect(() => {
    if (query.data) setDashboardCache(scopeKey, query.data);
  }, [query.data, scopeKey, setDashboardCache]);

  const data = query.data ?? (query.isError && cached ? cached : undefined);
  return { ...query, data, isCachedFallback: query.isError && !!cached, lastDashboardSyncAt };
}

export function useDailyExpenseReport(params?: ExpenseReportParams) {
  const cacheKey = reportScopeKey("daily", params);
  const cached = useExpenseStore((s) => s.reportCacheByScopeAndKey[cacheKey] as Awaited<ReturnType<typeof expenseApi.getDailyExpenseReport>> | undefined);
  const lastReportSyncAt = useExpenseStore((s) => s.lastReportSyncAtByScopeAndKey[cacheKey] ?? null);
  const setReportCache = useExpenseStore((s) => s.setReportCache);
  const query = useQuery({ queryKey: keys.dailyReport(params), queryFn: () => expenseApi.getDailyExpenseReport(params), ...queryOptions });
  useEffect(() => {
    if (query.data) setReportCache(cacheKey, query.data);
  }, [cacheKey, query.data, setReportCache]);
  return { ...query, data: query.data ?? (query.isError ? cached : undefined), isCachedFallback: query.isError && !!cached, lastReportSyncAt };
}

export function useMonthlyExpenseReport(params?: ExpenseReportParams) {
  const cacheKey = reportScopeKey("monthly", params);
  const cached = useExpenseStore((s) => s.reportCacheByScopeAndKey[cacheKey] as Awaited<ReturnType<typeof expenseApi.getMonthlyExpenseReport>> | undefined);
  const lastReportSyncAt = useExpenseStore((s) => s.lastReportSyncAtByScopeAndKey[cacheKey] ?? null);
  const setReportCache = useExpenseStore((s) => s.setReportCache);
  const query = useQuery({ queryKey: keys.monthlyReport(params), queryFn: () => expenseApi.getMonthlyExpenseReport(params), ...queryOptions });
  useEffect(() => {
    if (query.data) setReportCache(cacheKey, query.data);
  }, [cacheKey, query.data, setReportCache]);
  return { ...query, data: query.data ?? (query.isError ? cached : undefined), isCachedFallback: query.isError && !!cached, lastReportSyncAt };
}

export function usePlantWiseExpenseReport(params?: ExpenseReportParams) {
  const cacheKey = reportScopeKey("plant-wise", params);
  const cached = useExpenseStore((s) => s.reportCacheByScopeAndKey[cacheKey] as Awaited<ReturnType<typeof expenseApi.getPlantWiseExpenseReport>> | undefined);
  const lastReportSyncAt = useExpenseStore((s) => s.lastReportSyncAtByScopeAndKey[cacheKey] ?? null);
  const setReportCache = useExpenseStore((s) => s.setReportCache);
  const query = useQuery({ queryKey: keys.plantWiseReport(params), queryFn: () => expenseApi.getPlantWiseExpenseReport(params), ...queryOptions });
  useEffect(() => {
    if (query.data) setReportCache(cacheKey, query.data);
  }, [cacheKey, query.data, setReportCache]);
  return { ...query, data: query.data ?? (query.isError ? cached : undefined), isCachedFallback: query.isError && !!cached, lastReportSyncAt };
}

export function useCreateExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: expenseApi.createExpense,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.all });
    }
  });
}

export function useUpdateExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ expenseId, payload }: { expenseId: string; payload: Parameters<typeof expenseApi.updateExpense>[1] }) =>
      expenseApi.updateExpense(expenseId, payload),
    onSuccess: async (row) => {
      await queryClient.invalidateQueries({ queryKey: keys.all });
      if (row?.id) {
        await queryClient.invalidateQueries({ queryKey: keys.detail(row.id) });
      }
    }
  });
}

export function useExpenseOfflineSync() {
  const queryClient = useQueryClient();
  const queue = useExpenseStore((s) => s.queue);
  const dequeue = useExpenseStore((s) => s.dequeue);
  const updateState = useExpenseStore((s) => s.updateState);
  const scopeKey = userScopeKey();
  const queueStateKey = queue.map((entry) => `${entry.localId}:${entry.scopeKey}:${entry.state}`).join("|");

  useEffect(() => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const pending = queue.filter((entry) => entry.scopeKey === scopeKey && (entry.state === "pending" || entry.state === "failed")).sort((a, b) => a.createdAt - b.createdAt);
    if (!pending.length) return;

    let cancelled = false;
    const process = async () => {
      for (const item of pending) {
        if (cancelled) return;
        try {
          updateState(item.localId, "syncing");
          await expenseApi.createExpense(item.payload);
          dequeue(item.localId);
          await queryClient.invalidateQueries({ queryKey: keys.all });
        } catch (error: any) {
          updateState(item.localId, "failed", error?.userMessage ?? error?.message ?? "Sync failed");
        }
      }
    };
    void process();

    return () => {
      cancelled = true;
    };
  }, [dequeue, queryClient, queue, queueStateKey, scopeKey, updateState]);
}
