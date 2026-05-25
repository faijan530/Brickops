"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useAuthStore } from "@/store/auth.store";
import type { ExpenseDashboardDto, ExpenseDto } from "./api";

type QueueState = "pending" | "syncing" | "failed";

export type ExpenseQueueItem = {
  localId: string;
  scopeKey: string;
  payload: {
    plantId: string;
    categoryId: string;
    amount: number;
    expenseDate: string;
    paymentMethod?: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
    paidByUserId?: string;
    paymentTimestamp?: string;
    paymentNotes?: string;
    notes?: string;
    idempotencyKey: string;
  };
  state: QueueState;
  error?: string | null;
  createdAt: number;
};

interface ExpenseStoreState {
  queue: ExpenseQueueItem[];
  recentExpensesByScope: Record<string, ExpenseDto[]>;
  dashboardByScope: Record<string, ExpenseDashboardDto>;
  reportCacheByScopeAndKey: Record<string, unknown[]>;
  lastDashboardSyncAtByScope: Record<string, string>;
  lastRecentSyncAtByScope: Record<string, string>;
  lastReportSyncAtByScopeAndKey: Record<string, string>;
  enqueueCreate: (payload: Omit<ExpenseQueueItem["payload"], "idempotencyKey">) => void;
  dequeue: (localId: string) => void;
  updateState: (localId: string, state: QueueState, error?: string | null) => void;
  setRecentExpensesCache: (scopeKey: string, rows: ExpenseDto[]) => void;
  setDashboardCache: (scopeKey: string, value: ExpenseDashboardDto) => void;
  setReportCache: (cacheKey: string, rows: unknown[]) => void;
}

export const useExpenseStore = create<ExpenseStoreState>()(
  persist(
    (set) => ({
      queue: [],
      recentExpensesByScope: {},
      dashboardByScope: {},
      reportCacheByScopeAndKey: {},
      lastDashboardSyncAtByScope: {},
      lastRecentSyncAtByScope: {},
      lastReportSyncAtByScopeAndKey: {},
      enqueueCreate: (payload) =>
        set((state) => {
          const auth = useAuthStore.getState();
          const scopeKey = auth.user ? `${auth.user.tenantId}:${auth.user.id}` : "anonymous";
          return {
            queue: [
              ...state.queue,
              {
                localId: crypto.randomUUID(),
                scopeKey,
                payload: { ...payload, idempotencyKey: crypto.randomUUID() },
                state: "pending",
                createdAt: Date.now()
              }
            ]
          };
        }),
      dequeue: (localId) => set((state) => ({ queue: state.queue.filter((entry) => entry.localId !== localId) })),
      updateState: (localId, status, error = null) =>
        set((state) => ({
          queue: state.queue.map((entry) => (entry.localId === localId ? { ...entry, state: status, error } : entry))
        })),
      setRecentExpensesCache: (scopeKey, rows) =>
        set((state) => ({
          recentExpensesByScope: { ...state.recentExpensesByScope, [scopeKey]: rows },
          lastRecentSyncAtByScope: { ...state.lastRecentSyncAtByScope, [scopeKey]: new Date().toISOString() }
        })),
      setDashboardCache: (scopeKey, value) =>
        set((state) => ({
          dashboardByScope: { ...state.dashboardByScope, [scopeKey]: value },
          lastDashboardSyncAtByScope: { ...state.lastDashboardSyncAtByScope, [scopeKey]: new Date().toISOString() }
        })),
      setReportCache: (cacheKey, rows) =>
        set((state) => ({
          reportCacheByScopeAndKey: { ...state.reportCacheByScopeAndKey, [cacheKey]: rows },
          lastReportSyncAtByScopeAndKey: { ...state.lastReportSyncAtByScopeAndKey, [cacheKey]: new Date().toISOString() }
        }))
    }),
    {
      name: "brickops-expense-store-v1"
    }
  )
);
