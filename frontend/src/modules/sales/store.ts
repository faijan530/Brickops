"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

type QueueState = "pending" | "syncing" | "failed";

export type SalesQueueKind = "sale" | "sale-cancel";

export type SalesQueueItem = {
  localId: string;
  scopeKey: string;
  kind: SalesQueueKind;
  payload: Record<string, unknown>;
  state: QueueState;
  error?: string | null;
  createdAt: number;
};

interface SalesStoreState {
  queue: SalesQueueItem[];
  invoiceCacheByScopeSale: Record<string, unknown>;
  ledgerCacheByScopeSale: Record<string, unknown[]>;
  cacheUpdatedAtByScopeSale: Record<string, string>;
  enqueue: (item: Omit<SalesQueueItem, "localId" | "state" | "createdAt">) => void;
  dequeue: (localId: string) => void;
  updateState: (localId: string, state: QueueState, error?: string | null) => void;
  scopedQueue: (scopeKey: string) => SalesQueueItem[];
  setInvoiceCache: (scopeSaleKey: string, invoice: unknown) => void;
  setLedgerCache: (scopeSaleKey: string, ledgerRows: unknown[]) => void;
}

export const useSalesStore = create<SalesStoreState>()(
  persist(
    (set, get) => ({
      queue: [],
      invoiceCacheByScopeSale: {},
      ledgerCacheByScopeSale: {},
      cacheUpdatedAtByScopeSale: {},
      enqueue: (item) =>
        set((state) => ({
          queue: [...state.queue, { ...item, localId: crypto.randomUUID(), state: "pending", createdAt: Date.now() }]
        })),
      dequeue: (localId) => set((state) => ({ queue: state.queue.filter((entry) => entry.localId !== localId) })),
      updateState: (localId, stateValue, error = null) =>
        set((state) => ({ queue: state.queue.map((entry) => (entry.localId === localId ? { ...entry, state: stateValue, error } : entry)) })),
      scopedQueue: (scopeKey) => get().queue.filter((entry) => entry.scopeKey === scopeKey),
      setInvoiceCache: (scopeSaleKey, invoice) =>
        set((state) => ({
          invoiceCacheByScopeSale: { ...state.invoiceCacheByScopeSale, [scopeSaleKey]: invoice },
          cacheUpdatedAtByScopeSale: { ...state.cacheUpdatedAtByScopeSale, [scopeSaleKey]: new Date().toISOString() }
        })),
      setLedgerCache: (scopeSaleKey, ledgerRows) =>
        set((state) => ({
          ledgerCacheByScopeSale: { ...state.ledgerCacheByScopeSale, [scopeSaleKey]: ledgerRows },
          cacheUpdatedAtByScopeSale: { ...state.cacheUpdatedAtByScopeSale, [scopeSaleKey]: new Date().toISOString() }
        }))
    }),
    { name: "brickops-sales-store-v2" }
  )
);
