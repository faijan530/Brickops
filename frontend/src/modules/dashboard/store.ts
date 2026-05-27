"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useAuthStore } from "@/store/auth.store";
import type { DashboardAlertDto, DashboardSummaryDto } from "./api";

type State = {
  summaryByScope: Record<string, DashboardSummaryDto>;
  alertsByScope: Record<string, DashboardAlertDto[]>;
  lastSummarySyncAtByScope: Record<string, string>;
  lastAlertsSyncAtByScope: Record<string, string>;
  setSummary: (scope: string, summary: DashboardSummaryDto) => void;
  setAlerts: (scope: string, alerts: DashboardAlertDto[]) => void;
};

export const dashboardScopeKey = () => {
  const user = useAuthStore.getState().user;
  return user ? `${user.tenantId}:${user.id}` : "anonymous";
};

export const useDashboardStore = create<State>()(
  persist(
    (set) => ({
      summaryByScope: {},
      alertsByScope: {},
      lastSummarySyncAtByScope: {},
      lastAlertsSyncAtByScope: {},
      setSummary: (scope, summary) =>
        set((state) => ({
          summaryByScope: { ...state.summaryByScope, [scope]: summary },
          lastSummarySyncAtByScope: { ...state.lastSummarySyncAtByScope, [scope]: new Date().toISOString() }
        })),
      setAlerts: (scope, alerts) =>
        set((state) => ({
          alertsByScope: { ...state.alertsByScope, [scope]: alerts },
          lastAlertsSyncAtByScope: { ...state.lastAlertsSyncAtByScope, [scope]: new Date().toISOString() }
        }))
    }),
    { name: "brickops-dashboard-cache-v1" }
  )
);

