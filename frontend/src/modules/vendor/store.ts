"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { VendorDto, VendorLedgerDto, VendorPaymentMethod, VendorSummaryDto } from "./api";

export interface QueuedVendorPayment {
  localId: string;
  vendorId: string;
  amount: number;
  paymentMethod: VendorPaymentMethod;
  paymentDate: string;
  notes?: string;
  queuedAt: string;
}

type VendorStoreState = {
  vendors: VendorDto[];
  summaries: VendorSummaryDto[];
  ledgerByVendor: Record<string, VendorLedgerDto[]>;
  queue: QueuedVendorPayment[];
  setCache: (vendors: VendorDto[], summaries: VendorSummaryDto[]) => void;
  setVendorLedgerCache: (vendorId: string, rows: VendorLedgerDto[]) => void;
  enqueuePayment: (item: Omit<QueuedVendorPayment, "localId" | "queuedAt">) => string;
  dequeuePayment: (localId: string) => void;
};

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const useVendorStore = create<VendorStoreState>()(
  persist(
    (set) => ({
      vendors: [],
      summaries: [],
      ledgerByVendor: {},
      queue: [],
      setCache: (vendors, summaries) => set({ vendors, summaries }),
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

          return {
            ledgerByVendor: {
              ...state.ledgerByVendor,
              [vendorId]: rows
            }
          };
        }),
      enqueuePayment: (item) => {
        const localId = uid();
        set((state) => ({
          queue: [...state.queue, { ...item, localId, queuedAt: new Date().toISOString() }]
        }));
        return localId;
      },
      dequeuePayment: (localId) => set((state) => ({ queue: state.queue.filter((q) => q.localId !== localId) }))
    }),
    { name: "brickops-vendor-cache-v1" }
  )
);
