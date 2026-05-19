import { create } from "zustand";
import { persist } from "zustand/middleware";
import { orderRecentCustomerIds } from "./customer-lookup-utils";

type QueueState = "pending" | "syncing" | "failed";

export interface CustomerPaymentQueueItem {
  localId: string;
  customerId: string;
  amount: number;
  paymentMethod: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
  paymentDate: string;
  notes?: string;
  queuedByUserId?: string;
  state?: QueueState;
  error?: string | null;
}
export interface CustomerSaleQueueItem {
  localId: string;
  customerId: string;
  totalAmount: number;
  receivedAmount: number;
  saleDate: string;
  paymentMethod?: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
  notes?: string;
  queuedByUserId?: string;
  state?: QueueState;
  error?: string | null;
}

interface CustomerStoreState {
  queue: CustomerPaymentQueueItem[];
  saleQueue: CustomerSaleQueueItem[];
  scopeKey: string | null;
  customerLookup: Array<{ id: string; name: string; mobile?: string | null; gstin?: string | null; district?: string | null; status?: "ACTIVE" | "INACTIVE"; outstanding?: string | null; lastPaymentDate?: string | null }>;
  recentCustomerIds: string[];
  ledgerByCustomer: Record<string, Array<{ id: string; entryType: "SALE" | "PAYMENT" | "ADJUSTMENT"; debit: string; credit: string; balanceAfter: string; referenceType?: "SALE" | "ADJUSTMENT" | "PAYMENT"; referenceId?: string | null; linkedSaleId?: string | null; actor?: { id: string; fullName: string; role?: string | null } | null; notes?: string | null; createdAt: string }>>;
  paymentHistoryByCustomer: Record<string, Array<{ id: string; amount: string; paymentMethod: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE"; paymentDate: string; notes?: string | null; createdAt: string }>>;
  outstandingDashboardCache: {
    totalSales: string;
    totalReceived: string;
    totalOutstanding: string;
    outstandingCustomers: number;
    overdueCustomers?: number;
  } | null;
  lastSyncAt: string | null;
  initializeScope: (tenantId?: string, userId?: string) => void;
  setLookupCache: (rows: Array<{ id: string; name: string; mobile?: string | null; gstin?: string | null; district?: string | null; status?: "ACTIVE" | "INACTIVE"; outstanding?: string | null; lastPaymentDate?: string | null }>) => void;
  touchRecentCustomer: (customerId: string) => void;
  setLedgerCache: (customerId: string, rows: CustomerStoreState["ledgerByCustomer"][string]) => void;
  setPaymentHistoryCache: (customerId: string, rows: CustomerStoreState["paymentHistoryByCustomer"][string]) => void;
  enqueuePayment: (item: CustomerPaymentQueueItem) => void;
  dequeuePayment: (localId: string) => void;
  updatePaymentState: (localId: string, state: QueueState, error?: string | null) => void;
  enqueueSale: (item: CustomerSaleQueueItem) => void;
  dequeueSale: (localId: string) => void;
  updateSaleState: (localId: string, state: QueueState, error?: string | null) => void;
  setOutstandingDashboardCache: (data: CustomerStoreState["outstandingDashboardCache"]) => void;
}

export const useCustomerStore = create<CustomerStoreState>()(
  persist(
    (set, get) => ({
      queue: [],
      saleQueue: [],
      scopeKey: null,
      customerLookup: [],
      recentCustomerIds: [],
      ledgerByCustomer: {},
      paymentHistoryByCustomer: {},
      outstandingDashboardCache: null,
      lastSyncAt: null,
      initializeScope: (tenantId, userId) => {
        const nextScope = tenantId && userId ? `${tenantId}:${userId}` : null;
        if (get().scopeKey === nextScope) return;
        set({ scopeKey: nextScope, queue: [], saleQueue: [], customerLookup: [], recentCustomerIds: [], ledgerByCustomer: {}, paymentHistoryByCustomer: {}, outstandingDashboardCache: null, lastSyncAt: null });
      },
      setLookupCache: (rows) => set({ customerLookup: rows, lastSyncAt: new Date().toISOString() }),
      touchRecentCustomer: (customerId) =>
        set((state) => {
          const deduped = orderRecentCustomerIds(state.recentCustomerIds, customerId, 20);
          return { recentCustomerIds: deduped };
        }),
      setLedgerCache: (customerId, rows) =>
        set((state) => {
          const current = state.ledgerByCustomer[customerId] ?? [];
          if (
            current.length === rows.length &&
            current[0]?.id === rows[0]?.id &&
            current[current.length - 1]?.id === rows[rows.length - 1]?.id
          ) {
            return state;
          }
          return { ledgerByCustomer: { ...state.ledgerByCustomer, [customerId]: rows }, lastSyncAt: new Date().toISOString() };
        }),
      setPaymentHistoryCache: (customerId, rows) =>
        set((state) => {
          const current = state.paymentHistoryByCustomer[customerId] ?? [];
          if (
            current.length === rows.length &&
            current[0]?.id === rows[0]?.id &&
            current[current.length - 1]?.id === rows[rows.length - 1]?.id
          ) {
            return state;
          }
          return { paymentHistoryByCustomer: { ...state.paymentHistoryByCustomer, [customerId]: rows }, lastSyncAt: new Date().toISOString() };
        }),
      enqueuePayment: (item) => set((state) => ({ queue: [...state.queue, item] })),
      dequeuePayment: (localId) => set((state) => ({ queue: state.queue.filter((entry) => entry.localId !== localId) })),
      updatePaymentState: (localId, status, error = null) =>
        set((state) => ({
          queue: state.queue.map((entry) => (entry.localId === localId ? { ...entry, state: status, error } : entry))
        })),
      enqueueSale: (item) => set((state) => ({ saleQueue: [...state.saleQueue, item] })),
      dequeueSale: (localId) => set((state) => ({ saleQueue: state.saleQueue.filter((entry) => entry.localId !== localId) })),
      updateSaleState: (localId, status, error = null) =>
        set((state) => ({
          saleQueue: state.saleQueue.map((entry) => (entry.localId === localId ? { ...entry, state: status, error } : entry))
        })),
      setOutstandingDashboardCache: (data) => set({ outstandingDashboardCache: data, lastSyncAt: new Date().toISOString() })
    }),
    { name: "brickops-customer-store" }
  )
);
