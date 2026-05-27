"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { dashboardApi } from "./api";
import { dashboardScopeKey, useDashboardStore } from "./store";

const queryOptions = { staleTime: 30_000, refetchOnReconnect: true, refetchOnWindowFocus: false, retry: 1 } as const;

export function useDashboardSummary(params?: { plantId?: string }) {
  const scope = dashboardScopeKey();
  const cached = useDashboardStore((s) => s.summaryByScope[scope]);
  const lastSync = useDashboardStore((s) => s.lastSummarySyncAtByScope[scope] ?? null);
  const setSummary = useDashboardStore((s) => s.setSummary);
  const query = useQuery({ queryKey: ["dashboard", "summary", JSON.stringify(params ?? {})], queryFn: () => dashboardApi.getSummary(params), ...queryOptions });
  useEffect(() => {
    if (query.data) setSummary(scope, query.data);
  }, [query.data, scope, setSummary]);
  return { ...query, data: query.data ?? (query.isError ? cached : undefined), isCachedFallback: query.isError && !!cached, lastSummarySyncAt: lastSync };
}

export function useDashboardAlerts(params?: { plantId?: string; unresolvedOnly?: boolean }) {
  const scope = dashboardScopeKey();
  const cached = useDashboardStore((s) => s.alertsByScope[scope]);
  const lastSync = useDashboardStore((s) => s.lastAlertsSyncAtByScope[scope] ?? null);
  const setAlerts = useDashboardStore((s) => s.setAlerts);
  const query = useQuery({ queryKey: ["dashboard", "alerts", JSON.stringify(params ?? {})], queryFn: () => dashboardApi.getAlerts(params), ...queryOptions });
  useEffect(() => {
    if (query.data?.rows) setAlerts(scope, query.data.rows);
  }, [query.data, scope, setAlerts]);
  return {
    ...query,
    data: query.data ?? (query.isError && cached ? { rows: cached, total: cached.length, generatedAt: lastSync ?? new Date().toISOString() } : undefined),
    isCachedFallback: query.isError && !!cached,
    lastAlertsSyncAt: lastSync
  };
}

