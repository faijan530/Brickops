"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createVendorAdjustment,
  createVendor,
  createVendorPayment,
  disableVendor,
  getOutstandingList,
  getVendor,
  getVendorFinancialDashboard,
  getVendorLedger,
  listVendorPayments,
  getVendorSummary,
  getVendorSyncSnapshot,
  listVendors,
  updateVendor,
  reverseVendorPayment
} from "./api";
import { useAuthStore } from "@/store/auth.store";
import { useVendorStore } from "./store";

const keys = {
  vendors: ["vendor", "list"] as const,
  dashboard: ["vendor", "dashboard"] as const,
  outstanding: ["vendor", "outstanding"] as const,
  summary: (vendorId: string) => ["vendor", "summary", vendorId] as const,
  ledger: (vendorId: string) => ["vendor", "ledger", vendorId] as const,
  payments: (vendorId: string) => ["vendor", "payments", vendorId] as const,
  details: (vendorId: string) => ["vendor", "details", vendorId] as const
};

const queryOptions = { staleTime: 20_000, refetchOnWindowFocus: false, refetchOnReconnect: true, retry: 1 } as const;

export const processVendorPaymentQueue = async (input: {
  queue: Array<{ localId: string; vendorId: string; amount: number; paymentMethod: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE"; paymentDate: string; notes?: string; plantId?: string; cashierId?: string; queuedByUserId?: string; state?: "pending" | "syncing" | "failed" }>;
  isOnline: boolean;
  isMutationPending: boolean;
  currentUserId?: string;
  createPayment: (payload: { vendorId: string; amount: number; paymentMethod: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE"; paymentDate: string; notes?: string; plantId?: string; cashierId?: string; idempotencyKey: string }) => Promise<unknown>;
  dequeue: (localId: string) => void;
  updateState: (localId: string, state: "pending" | "syncing" | "failed", error?: string | null) => void;
}) => {
  if (!input.isOnline || input.isMutationPending || !input.queue.length) return;

  for (const item of input.queue) {
    if (item.queuedByUserId && input.currentUserId && item.queuedByUserId !== input.currentUserId) continue;
    if (item.state === "syncing") continue;
    try {
      input.updateState(item.localId, "syncing");
      await input.createPayment({
        vendorId: item.vendorId,
        amount: item.amount,
        paymentMethod: item.paymentMethod,
        paymentDate: item.paymentDate,
        notes: item.notes,
        plantId: item.plantId,
        cashierId: item.cashierId,
        idempotencyKey: item.localId
      });
      input.dequeue(item.localId);
    } catch {
      input.updateState(item.localId, "failed", "Payment replay failed. Please retry.");
      break;
    }
  }
};

export const useVendorList = (params?: { search?: string; status?: "ACTIVE" | "INACTIVE" | "ALL"; page?: number; pageSize?: number }) => {
  const accessToken = useAuthStore((s) => s.accessToken);
  return useQuery({ queryKey: [...keys.vendors, params ?? {}], queryFn: () => listVendors(params), enabled: Boolean(accessToken), ...queryOptions });
};

export const useVendorDetails = (vendorId?: string) => useQuery({ queryKey: vendorId ? keys.details(vendorId) : ["vendor", "details", "none"], queryFn: () => getVendor(vendorId!), enabled: Boolean(vendorId), ...queryOptions });
export const useVendorSummary = (vendorId?: string) => useQuery({ queryKey: vendorId ? keys.summary(vendorId) : ["vendor", "summary", "none"], queryFn: () => getVendorSummary(vendorId!), enabled: Boolean(vendorId), ...queryOptions });
export const useVendorLedger = (
  vendorId?: string,
  params?: {
    page?: number;
    pageSize?: number;
    entryType?: "PURCHASE" | "PAYMENT" | "ADJUSTMENT";
    dateFrom?: string;
    dateTo?: string;
    referenceType?: "PURCHASE" | "ADJUSTMENT" | "PRODUCTION" | "PAYMENT";
    referenceId?: string;
  }
) =>
  useQuery({
    queryKey: vendorId ? [...keys.ledger(vendorId), params ?? {}] : ["vendor", "ledger", "none"],
    queryFn: () => getVendorLedger(vendorId!, params),
    enabled: Boolean(vendorId),
    ...queryOptions
  });
export const useVendorPayments = (vendorId?: string) =>
  useQuery({
    queryKey: vendorId ? keys.payments(vendorId) : ["vendor", "payments", "none"],
    queryFn: async () => listVendorPayments({ pageSize: 100, vendorId }),
    enabled: Boolean(vendorId),
    ...queryOptions
  });
export const useVendorDashboard = () => useQuery({ queryKey: keys.dashboard, queryFn: getVendorFinancialDashboard, ...queryOptions });
export const useOutstandingVendors = () => useQuery({ queryKey: keys.outstanding, queryFn: () => getOutstandingList({ pageSize: 100 }), ...queryOptions });

export const useCreateVendor = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: createVendor, onSuccess: async () => { await qc.invalidateQueries({ queryKey: keys.vendors }); } });
};

export const useUpdateVendor = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateVendor>[1] }) => updateVendor(id, payload), onSuccess: async () => { await qc.invalidateQueries({ queryKey: keys.vendors }); } });
};

export const useDisableVendor = () => {
  const qc = useQueryClient();
  return useMutation({ mutationFn: disableVendor, onSuccess: async () => { await qc.invalidateQueries({ queryKey: keys.vendors }); } });
};

export const useCreateVendorPayment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createVendorPayment,
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.dashboard }),
        qc.invalidateQueries({ queryKey: keys.outstanding }),
        qc.invalidateQueries({ queryKey: keys.summary(vars.vendorId) }),
        qc.invalidateQueries({ queryKey: keys.ledger(vars.vendorId) }),
        qc.invalidateQueries({ queryKey: keys.payments(vars.vendorId) })
      ]);
    }
  });
};

export const useCreateVendorAdjustment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createVendorAdjustment,
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.dashboard }),
        qc.invalidateQueries({ queryKey: keys.outstanding }),
        qc.invalidateQueries({ queryKey: keys.summary(vars.vendorId) }),
        qc.invalidateQueries({ queryKey: keys.ledger(vars.vendorId) })
      ]);
    }
  });
};

export const useVendorSync = () => {
  const setCache = useVendorStore((s) => s.setCache);
  return useMutation({ mutationFn: getVendorSyncSnapshot, onSuccess: (snapshot) => setCache(snapshot.vendors, snapshot.summaries) });
};

export const useVendorPaymentQueueSync = () => {
  const initializeScope = useVendorStore((s) => s.initializeScope);
  const queue = useVendorStore((s) => s.queue);
  const dequeue = useVendorStore((s) => s.dequeuePayment);
  const updateState = useVendorStore((s) => s.updatePaymentState);
  const createPayment = useCreateVendorPayment();
  const currentUserId = useAuthStore((s) => s.user?.id);
  const tenantId = useAuthStore((s) => s.user?.tenantId);

  useEffect(() => {
    initializeScope(tenantId, currentUserId);
  }, [initializeScope, tenantId, currentUserId]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const processQueue = async () => {
      await processVendorPaymentQueue({
        queue,
        isOnline: navigator.onLine,
        isMutationPending: createPayment.isPending,
        currentUserId,
        createPayment: createPayment.mutateAsync,
        dequeue,
        updateState
      });
    };

    const handler = () => void processQueue();
    void processQueue();
    window.addEventListener("online", handler);
    return () => window.removeEventListener("online", handler);
  }, [queue, dequeue, createPayment, currentUserId, updateState]);
};

export const useReverseVendorPayment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => reverseVendorPayment(id, { reason }),
    onSuccess: async (_data, vars) => {
      // Find what vendor this payment belongs to or invalidate generally
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.dashboard }),
        qc.invalidateQueries({ queryKey: keys.outstanding }),
        qc.invalidateQueries({ queryKey: ["vendor"] }), // Invalidates list, summary, ledger, and details for all vendors
        qc.invalidateQueries({ queryKey: ["inventory"] }) // Invalidates stocks, purchases, ledger, etc.
      ]);
    }
  });
};

