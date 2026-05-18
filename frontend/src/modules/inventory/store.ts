"use client";

import { create } from "zustand";
import type { MaterialLedgerEntryDto, MaterialStockDto } from "./api";

export type QueueState = "pending" | "syncing" | "failed" | "synced";

type QueueMeta = {
  state: QueueState;
  lastError?: string | null;
  lastAttemptAt?: string | null;
  syncedAt?: string | null;
  retries: number;
  tenantId: string;
  userId: string;
  plantId?: string;
};

type PendingPurchase = {
  localId: string;
  payload: Record<string, unknown>;
  createdAt: string;
  meta: QueueMeta;
};

type PendingAdjustment = {
  localId: string;
  payload: Record<string, unknown>;
  createdAt: string;
  meta: QueueMeta;
};

type PersistedState = {
  purchaseQueue: PendingPurchase[];
  adjustmentQueue: PendingAdjustment[];
  cachedStocks: MaterialStockDto[];
  cachedLedger: MaterialLedgerEntryDto[];
  cachedLowStock: MaterialStockDto[];
  lastSyncAt: string | null;
  lastSyncSuccessAt: string | null;
  syncHealth: "healthy" | "degraded" | "offline";
};

type InventoryStore = PersistedState & {
  scopeKey: string | null;
  initializeScope: (tenantId?: string, userId?: string) => void;
  clearScope: () => void;
  enqueuePurchase: (payload: Record<string, unknown>) => string;
  dequeuePurchase: (localId: string) => void;
  enqueueAdjustment: (payload: Record<string, unknown>) => string;
  dequeueAdjustment: (localId: string) => void;
  setPurchaseQueue: (rows: PendingPurchase[]) => void;
  setAdjustmentQueue: (rows: PendingAdjustment[]) => void;
  updatePurchaseState: (localId: string, state: QueueState, error?: string | null) => void;
  updateAdjustmentState: (localId: string, state: QueueState, error?: string | null) => void;
  setCachedStocks: (rows: MaterialStockDto[]) => void;
  setCachedLedger: (rows: MaterialLedgerEntryDto[]) => void;
  setCachedLowStock: (rows: MaterialStockDto[]) => void;
  markSync: (status: "success" | "failure" | "offline") => void;
};

const baseState: PersistedState = {
  purchaseQueue: [],
  adjustmentQueue: [],
  cachedStocks: [],
  cachedLedger: [],
  cachedLowStock: [],
  lastSyncAt: null,
  lastSyncSuccessAt: null,
  syncHealth: "healthy"
};

const storagePrefix = "brickops-inventory-store";

const getStorageKey = (scopeKey: string) => `${storagePrefix}:${scopeKey}`;

const hydrate = (scopeKey: string): PersistedState => {
  if (typeof window === "undefined") return { ...baseState };
  try {
    const raw = localStorage.getItem(getStorageKey(scopeKey));
    if (!raw) return { ...baseState };
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      purchaseQueue: parsed.purchaseQueue ?? [],
      adjustmentQueue: parsed.adjustmentQueue ?? [],
      cachedStocks: parsed.cachedStocks ?? [],
      cachedLedger: parsed.cachedLedger ?? [],
      cachedLowStock: parsed.cachedLowStock ?? [],
      lastSyncAt: parsed.lastSyncAt ?? null,
      lastSyncSuccessAt: parsed.lastSyncSuccessAt ?? null,
      syncHealth: parsed.syncHealth ?? "healthy"
    };
  } catch {
    return { ...baseState };
  }
};

const persistScoped = (scopeKey: string | null, state: PersistedState) => {
  if (typeof window === "undefined" || !scopeKey) return;
  localStorage.setItem(getStorageKey(scopeKey), JSON.stringify(state));
};

const selectPersisted = (state: InventoryStore): PersistedState => ({
  purchaseQueue: state.purchaseQueue,
  adjustmentQueue: state.adjustmentQueue,
  cachedStocks: state.cachedStocks,
  cachedLedger: state.cachedLedger,
  cachedLowStock: state.cachedLowStock,
  lastSyncAt: state.lastSyncAt,
  lastSyncSuccessAt: state.lastSyncSuccessAt,
  syncHealth: state.syncHealth
});

export const useInventoryStore = create<InventoryStore>((set, get) => ({
  scopeKey: null,
  ...baseState,
  initializeScope: (tenantId, userId) => {
    const scopeKey = tenantId && userId ? `${tenantId}:${userId}` : null;
    if (!scopeKey) {
      set({ scopeKey: null, ...baseState });
      return;
    }
    const hydrated = hydrate(scopeKey);
    set({ scopeKey, ...hydrated });
  },
  clearScope: () => set({ scopeKey: null, ...baseState }),
  enqueuePurchase: (payload) => {
    const scopeKey = get().scopeKey;
    if (!scopeKey) return "";
    const [tenantId, userId] = scopeKey.split(":");
    const localId = crypto.randomUUID();
    const next: PendingPurchase[] = [
      ...get().purchaseQueue,
      {
        localId,
        payload: { ...payload, idempotencyKey: localId },
        createdAt: new Date().toISOString(),
        meta: {
          state: "pending",
          retries: 0,
          tenantId,
          userId,
          plantId: typeof payload.plantId === "string" ? payload.plantId : undefined
        }
      }
    ];
    const patch = { purchaseQueue: next };
    set(patch);
    persistScoped(scopeKey, { ...selectPersisted(get()), ...patch });
    return localId;
  },
  dequeuePurchase: (localId) => {
    const scopeKey = get().scopeKey;
    const next = get().purchaseQueue.filter((x) => x.localId !== localId);
    const patch = { purchaseQueue: next };
    set(patch);
    persistScoped(scopeKey, { ...selectPersisted(get()), ...patch });
  },
  enqueueAdjustment: (payload) => {
    const scopeKey = get().scopeKey;
    if (!scopeKey) return "";
    const [tenantId, userId] = scopeKey.split(":");
    const localId = crypto.randomUUID();
    const next: PendingAdjustment[] = [
      ...get().adjustmentQueue,
      {
        localId,
        payload: { ...payload, idempotencyKey: localId },
        createdAt: new Date().toISOString(),
        meta: {
          state: "pending",
          retries: 0,
          tenantId,
          userId,
          plantId: typeof payload.plantId === "string" ? payload.plantId : undefined
        }
      }
    ];
    const patch = { adjustmentQueue: next };
    set(patch);
    persistScoped(scopeKey, { ...selectPersisted(get()), ...patch });
    return localId;
  },
  dequeueAdjustment: (localId) => {
    const scopeKey = get().scopeKey;
    const next = get().adjustmentQueue.filter((x) => x.localId !== localId);
    const patch = { adjustmentQueue: next };
    set(patch);
    persistScoped(scopeKey, { ...selectPersisted(get()), ...patch });
  },
  setPurchaseQueue: (rows) => {
    const scopeKey = get().scopeKey;
    const patch = { purchaseQueue: rows };
    set(patch);
    persistScoped(scopeKey, { ...selectPersisted(get()), ...patch });
  },
  setAdjustmentQueue: (rows) => {
    const scopeKey = get().scopeKey;
    const patch = { adjustmentQueue: rows };
    set(patch);
    persistScoped(scopeKey, { ...selectPersisted(get()), ...patch });
  },
  updatePurchaseState: (localId, state, error) => {
    const scopeKey = get().scopeKey;
    const now = new Date().toISOString();
    const next = get().purchaseQueue.map((item) =>
      item.localId === localId
        ? {
            ...item,
            meta: {
              ...item.meta,
              state,
              lastError: error ?? null,
              lastAttemptAt: now,
              retries: item.meta.retries + (state === "failed" ? 1 : 0),
              syncedAt: state === "synced" ? now : item.meta.syncedAt ?? null
            }
          }
        : item
    );
    const patch = { purchaseQueue: next };
    set(patch);
    persistScoped(scopeKey, { ...selectPersisted(get()), ...patch });
  },
  updateAdjustmentState: (localId, state, error) => {
    const scopeKey = get().scopeKey;
    const now = new Date().toISOString();
    const next = get().adjustmentQueue.map((item) =>
      item.localId === localId
        ? {
            ...item,
            meta: {
              ...item.meta,
              state,
              lastError: error ?? null,
              lastAttemptAt: now,
              retries: item.meta.retries + (state === "failed" ? 1 : 0),
              syncedAt: state === "synced" ? now : item.meta.syncedAt ?? null
            }
          }
        : item
    );
    const patch = { adjustmentQueue: next };
    set(patch);
    persistScoped(scopeKey, { ...selectPersisted(get()), ...patch });
  },
  setCachedStocks: (rows) => {
    const scopeKey = get().scopeKey;
    const patch = { cachedStocks: rows };
    set(patch);
    persistScoped(scopeKey, { ...selectPersisted(get()), ...patch });
  },
  setCachedLedger: (rows) => {
    const scopeKey = get().scopeKey;
    const patch = { cachedLedger: rows };
    set(patch);
    persistScoped(scopeKey, { ...selectPersisted(get()), ...patch });
  },
  setCachedLowStock: (rows) => {
    const scopeKey = get().scopeKey;
    const patch = { cachedLowStock: rows };
    set(patch);
    persistScoped(scopeKey, { ...selectPersisted(get()), ...patch });
  },
  markSync: (status) => {
    const scopeKey = get().scopeKey;
    const now = new Date().toISOString();
    const patch: Pick<PersistedState, "lastSyncAt" | "lastSyncSuccessAt" | "syncHealth"> =
      status === "success"
        ? { lastSyncAt: now, lastSyncSuccessAt: now, syncHealth: "healthy" }
        : status === "offline"
        ? { lastSyncAt: now, lastSyncSuccessAt: get().lastSyncSuccessAt, syncHealth: "offline" }
        : { lastSyncAt: now, lastSyncSuccessAt: get().lastSyncSuccessAt, syncHealth: "degraded" };
    set(patch);
    persistScoped(scopeKey, { ...selectPersisted(get()), ...patch });
  }
}));
