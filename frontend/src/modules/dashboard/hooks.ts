"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardAnalyticsParams, dashboardApi } from "./api";
import { dashboardAnalyticsScopeKey, dashboardScopeKey, useDashboardStore } from "./store";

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

export function useDashboardOverview(params?: DashboardAnalyticsParams, enabled = true) {
  const scope = dashboardAnalyticsScopeKey(params);
  const cached = useDashboardStore((s) => s.overviewByScope[scope]);
  const lastSync = useDashboardStore((s) => s.lastOverviewSyncAtByScope[scope] ?? null);
  const setOverview = useDashboardStore((s) => s.setOverview);
  const query = useQuery({
    queryKey: ["dashboard", "overview", scope],
    queryFn: () => dashboardApi.getOverview(params),
    enabled,
    ...queryOptions
  });
  useEffect(() => {
    if (query.data) setOverview(scope, query.data);
  }, [query.data, scope, setOverview]);
  return {
    ...query,
    data: query.data ?? (query.isError ? cached : undefined),
    isCachedFallback: query.isError && !!cached,
    lastOverviewSyncAt: lastSync
  };
}

export function useDashboardTrends(params?: DashboardAnalyticsParams, enabled = true) {
  return useQuery({
    queryKey: ["dashboard", "trends", JSON.stringify(params ?? {})],
    queryFn: () => dashboardApi.getTrends(params),
    enabled,
    ...queryOptions
  });
}

export function useDashboardActionItems(params?: DashboardAnalyticsParams, enabled = true) {
  return useQuery({
    queryKey: ["dashboard", "action-items", JSON.stringify(params ?? {})],
    queryFn: () => dashboardApi.getActionItems(params),
    enabled,
    ...queryOptions
  });
}

export function useDashboardPlantComparison(params?: DashboardAnalyticsParams, enabled = true) {
  return useQuery({
    queryKey: ["dashboard", "plant-comparison", JSON.stringify(params ?? {})],
    queryFn: () => dashboardApi.getPlantComparison(params),
    enabled,
    ...queryOptions
  });
}

export function useDashboardProfitability(params?: DashboardAnalyticsParams, enabled = true) {
  return useQuery({
    queryKey: ["dashboard", "profitability", JSON.stringify(params ?? {})],
    queryFn: () => dashboardApi.getProfitability(params),
    enabled,
    ...queryOptions
  });
}

export function useDashboardAlerts(params?: { plantId?: string; unresolvedOnly?: boolean }) {
  const scope = `${dashboardScopeKey()}:${params?.plantId ?? "all"}`;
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
