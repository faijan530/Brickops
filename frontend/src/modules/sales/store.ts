"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

type QueueState = "pending" | "syncing" | "failed";

export type SalesQueueKind = "sale" | "dispatch" | "delivery" | "sale-status" | "dispatch-status";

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
  enqueue: (item: Omit<SalesQueueItem, "localId" | "state" | "createdAt">) => void;
  dequeue: (localId: string) => void;
  updateState: (localId: string, state: QueueState, error?: string | null) => void;
  scopedQueue: (scopeKey: string) => SalesQueueItem[];
}

export const useSalesStore = create<SalesStoreState>()(
  persist(
    (set, get) => ({
      queue: [],
      enqueue: (item) =>
        set((state) => ({
          queue: [...state.queue, { ...item, localId: crypto.randomUUID(), state: "pending", createdAt: Date.now() }]
        })),
      dequeue: (localId) => set((state) => ({ queue: state.queue.filter((entry) => entry.localId !== localId) })),
      updateState: (localId, stateValue, error = null) =>
        set((state) => ({ queue: state.queue.map((entry) => (entry.localId === localId ? { ...entry, state: stateValue, error } : entry)) })),
      scopedQueue: (scopeKey) => get().queue.filter((entry) => entry.scopeKey === scopeKey)
    }),
    { name: "brickops-sales-store-v2" }
  )
);
