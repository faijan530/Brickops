"use client";

import { create } from "zustand";
import { VendorDto, VendorLedgerDto, VendorPaymentMethod, VendorSummaryDto } from "./api";

export interface QueuedVendorPayment {
  localId: string;
  vendorId: string;
  amount: number;
  paymentMethod: VendorPaymentMethod;
  paymentDate: string;
  notes?: string;
  plantId?: string;
  cashierId?: string;
  queuedByUserId?: string;
  queuedByUserName?: string;
  queuedAt: string;
  state?: "pending" | "syncing" | "failed";
  lastError?: string | null;
}

type PersistedVendorState = {
  vendors: VendorDto[];
  summaries: VendorSummaryDto[];
  ledgerByVendor: Record<string, VendorLedgerDto[]>;
  queue: QueuedVendorPayment[];
};

type VendorStoreState = PersistedVendorState & {
  scopeKey: string | null;
  initializeScope: (tenantId?: string, userId?: string) => void;
  setCache: (vendors: VendorDto[], summaries: VendorSummaryDto[]) => void;
  setVendorLedgerCache: (vendorId: string, rows: VendorLedgerDto[]) => void;
  enqueuePayment: (item: Omit<QueuedVendorPayment, "localId" | "queuedAt">) => string;
  dequeuePayment: (localId: string) => void;
  updatePaymentState: (localId: string, state: "pending" | "syncing" | "failed", error?: string | null) => void;
};

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
const storagePrefix = "brickops-vendor-cache-v2";
const emptyState: PersistedVendorState = { vendors: [], summaries: [], ledgerByVendor: {}, queue: [] };

const keyFor = (scopeKey: string) => `${storagePrefix}:${scopeKey}`;

const hydrate = (scopeKey: string): PersistedVendorState => {
  if (typeof window === "undefined") return { ...emptyState };
  try {
    const raw = localStorage.getItem(keyFor(scopeKey));
    if (!raw) return { ...emptyState };
    const parsed = JSON.parse(raw) as Partial<PersistedVendorState>;
    return {
      vendors: parsed.vendors ?? [],
      summaries: parsed.summaries ?? [],
      ledgerByVendor: parsed.ledgerByVendor ?? {},
      queue: parsed.queue ?? []
    };
  } catch {
    return { ...emptyState };
  }
};

const persist = (scopeKey: string | null, state: PersistedVendorState) => {
  if (typeof window === "undefined" || !scopeKey) return;
  localStorage.setItem(keyFor(scopeKey), JSON.stringify(state));
};

const pickPersist = (state: VendorStoreState): PersistedVendorState => ({
  vendors: state.vendors,
  summaries: state.summaries,
  ledgerByVendor: state.ledgerByVendor,
  queue: state.queue
});

export const useVendorStore = create<VendorStoreState>((set, get) => ({
  scopeKey: null,
  ...emptyState,
  initializeScope: (tenantId, userId) => {
    const scopeKey = tenantId && userId ? `${tenantId}:${userId}` : null;
    if (!scopeKey) {
      set({ scopeKey: null, ...emptyState });
      return;
    }
    set({ scopeKey, ...hydrate(scopeKey) });
  },
  setCache: (vendors, summaries) => {
    const scopeKey = get().scopeKey;
    set({ vendors, summaries });
    persist(scopeKey, { ...pickPersist(get()), vendors, summaries });
  },
  setVendorLedgerCache: (vendorId, rows) =>
    set((state) => {
      const current = state.ledgerByVendor[vendorId] ?? [];
      const sameLength = current.length === rows.length;
      const unchanged =
        sameLength &&
        current.every((item, index) => {
          const next = rows[index];
          return (
            item?.id === next?.id &&
            item?.createdAt === next?.createdAt &&
            item?.debit === next?.debit &&
            item?.credit === next?.credit &&
            item?.balanceAfter === next?.balanceAfter
          );
        });

      if (unchanged) return state;
      const patch = {
        ledgerByVendor: {
          ...state.ledgerByVendor,
          [vendorId]: rows
        }
      };
      persist(state.scopeKey, { ...pickPersist({ ...state, ...patch } as VendorStoreState) });
      return patch;
    }),
  enqueuePayment: (item) => {
    const localId = uid();
    const nextItem: QueuedVendorPayment = { ...item, localId, queuedAt: new Date().toISOString(), state: "pending", lastError: null };
    const next = [...get().queue, nextItem];
    set({ queue: next });
    persist(get().scopeKey, { ...pickPersist(get()), queue: next });
    return localId;
  },
  dequeuePayment: (localId) => {
    const next = get().queue.filter((q) => q.localId !== localId);
    set({ queue: next });
    persist(get().scopeKey, { ...pickPersist(get()), queue: next });
  },
  updatePaymentState: (localId, state, error) => {
    const next = get().queue.map((item) => (item.localId === localId ? { ...item, state, lastError: error ?? null } : item));
    set({ queue: next });
    persist(get().scopeKey, { ...pickPersist(get()), queue: next });
  }
}));

