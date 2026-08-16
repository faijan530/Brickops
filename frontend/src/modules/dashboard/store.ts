"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useAuthStore } from "@/store/auth.store";
import type { DashboardAlertDto, DashboardAnalyticsParams, DashboardOverviewDto, DashboardSummaryDto } from "./api";

type State = {
  summaryByScope: Record<string, DashboardSummaryDto>;
  overviewByScope: Record<string, DashboardOverviewDto>;
  alertsByScope: Record<string, DashboardAlertDto[]>;
  lastSummarySyncAtByScope: Record<string, string>;
  lastOverviewSyncAtByScope: Record<string, string>;
  lastAlertsSyncAtByScope: Record<string, string>;
  setSummary: (scope: string, summary: DashboardSummaryDto) => void;
  setOverview: (scope: string, overview: DashboardOverviewDto) => void;
  setAlerts: (scope: string, alerts: DashboardAlertDto[]) => void;
};

export const dashboardScopeKey = () => {
  const user = useAuthStore.getState().user;
  return user ? `${user.tenantId}:${user.id}` : "anonymous";
};

export const dashboardAnalyticsScopeKey = (params?: DashboardAnalyticsParams) => {
  const base = dashboardScopeKey();
  return [base, params?.plantId ?? "all", params?.period ?? "TODAY", params?.dateFrom ?? "", params?.dateTo ?? ""].join(":");
};

export const useDashboardStore = create<State>()(
  persist(
    (set) => ({
      summaryByScope: {},
      overviewByScope: {},
      alertsByScope: {},
      lastSummarySyncAtByScope: {},
      lastOverviewSyncAtByScope: {},
      lastAlertsSyncAtByScope: {},
      setSummary: (scope, summary) =>
        set((state) => ({
          summaryByScope: { ...state.summaryByScope, [scope]: summary },
          lastSummarySyncAtByScope: { ...state.lastSummarySyncAtByScope, [scope]: new Date().toISOString() }
        })),
      setOverview: (scope, overview) =>
        set((state) => ({
          overviewByScope: { ...state.overviewByScope, [scope]: overview },
          lastOverviewSyncAtByScope: { ...state.lastOverviewSyncAtByScope, [scope]: new Date().toISOString() }
        })),
      setAlerts: (scope, alerts) =>
        set((state) => ({
          alertsByScope: { ...state.alertsByScope, [scope]: alerts },
          lastAlertsSyncAtByScope: { ...state.lastAlertsSyncAtByScope, [scope]: new Date().toISOString() }
        }))
    }),
    { name: "brickops-dashboard-cache-v2" }
  )
);
