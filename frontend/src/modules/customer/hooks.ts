"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createCustomerAdjustment, createCustomerPayment, createCustomerSale, downloadCustomerOutstandingPdf, downloadCustomerStatementPdf, getCustomerFinancialDashboard, getCustomerLedger, getCustomerStatement, getCustomerSummary, getCustomerSyncSnapshot, listCustomerOutstanding, listCustomerPayments, reverseCustomerPayment } from "./api";
import { useCustomerStore } from "./store";
import { useAuthStore } from "@/store/auth.store";
import type { CustomerLedgerDto, CustomerPaymentDto } from "./api";
import { errorMapper } from "@/utils/error";

const keys = {
  summary: (customerId: string) => ["customer", "summary", customerId] as const,
  ledger: (customerId: string) => ["customer", "ledger", customerId] as const
};

export const useCustomerSummary = (customerId?: string) =>
  useQuery({
    queryKey: customerId ? keys.summary(customerId) : ["customer", "summary", "none"],
    queryFn: () => getCustomerSummary(customerId!),
    enabled: Boolean(customerId),
    staleTime: 20_000,
    refetchOnWindowFocus: false,
    retry: 1
  });

export const useCustomerDashboard = () =>
  {
    const setOutstandingDashboardCache = useCustomerStore((s) => s.setOutstandingDashboardCache);
    const query = useQuery({
    queryKey: ["customer", "dashboard"],
    queryFn: getCustomerFinancialDashboard,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
    retry: 1
  });
    useEffect(() => {
      if (!query.data) return;
      setOutstandingDashboardCache({
        totalSales: query.data.totalSales,
        totalReceived: query.data.totalReceived,
        totalOutstanding: query.data.totalOutstanding,
        outstandingCustomers: query.data.outstandingCustomers,
        overdueCustomers: query.data.overdueCustomers
      });
    }, [query.data, setOutstandingDashboardCache]);
    return query;
};

export const useCustomerOutstanding = (params?: {
  page?: number;
  pageSize?: number;
  search?: string;
  state?: string;
  district?: string;
  minOutstanding?: number;
  maxOutstanding?: number;
  overdueOnly?: boolean;
  overdueDays?: number;
  salesDateFrom?: string;
  salesDateTo?: string;
  paymentStatus?: "DUE" | "PAID";
}) =>
  useQuery({
    queryKey: ["customer", "outstanding", params ?? {}],
    queryFn: () => listCustomerOutstanding(params),
    staleTime: 20_000,
    refetchOnWindowFocus: false,
    retry: 1
  });

export const useCustomerLedger = (customerId?: string, params?: {
  page?: number;
  pageSize?: number;
  entryType?: "SALE" | "PAYMENT" | "ADJUSTMENT";
  referenceType?: "SALE" | "PAYMENT" | "ADJUSTMENT";
  referenceId?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}) =>
  {
    const setLedgerCache = useCustomerStore((s) => s.setLedgerCache);
    const query = useQuery<{ rows: CustomerLedgerDto[]; total: number; page: number; pageSize: number }>({
    queryKey: customerId ? [...keys.ledger(customerId), params ?? {}] : ["customer", "ledger", "none"],
    queryFn: () => getCustomerLedger(customerId!, params),
    enabled: Boolean(customerId),
    staleTime: 20_000,
    refetchOnWindowFocus: false,
    retry: 1
  });
    useEffect(() => {
      if (customerId && query.data?.rows) setLedgerCache(customerId, query.data.rows);
    }, [customerId, query.data, setLedgerCache]);
    return query;
};

export const useCustomerPayments = (
  params?: { customerId?: string; paymentMethod?: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE"; dateFrom?: string; dateTo?: string; search?: string; page?: number; pageSize?: number }
) =>
  useQuery<{ rows: CustomerPaymentDto[]; total: number; page: number; pageSize: number }>({
    queryKey: ["customer", "payments", params ?? {}],
    queryFn: () => listCustomerPayments(params),
    staleTime: 20_000,
    refetchOnWindowFocus: false,
    retry: 1
  });

export const useCustomerStatement = (customerId?: string, params?: { dateFrom?: string; dateTo?: string; page?: number; pageSize?: number }) =>
  useQuery({
    queryKey: customerId ? ["customer", "statement", customerId, params ?? {}] : ["customer", "statement", "none"],
    queryFn: () => getCustomerStatement(customerId!, params),
    enabled: Boolean(customerId),
    staleTime: 20_000,
    refetchOnWindowFocus: false,
    retry: 1
  });

export const useDownloadCustomerStatementPdf = () =>
  useMutation({
    mutationFn: ({ customerId, params }: { customerId: string; params?: { dateFrom?: string; dateTo?: string } }) =>
      downloadCustomerStatementPdf(customerId, params)
  });

export const useDownloadCustomerOutstandingPdf = () =>
  useMutation({
    mutationFn: (params?: {
      search?: string;
      state?: string;
      district?: string;
      minOutstanding?: number;
      maxOutstanding?: number;
      overdueOnly?: boolean;
      overdueDays?: number;
      salesDateFrom?: string;
      salesDateTo?: string;
      paymentStatus?: "DUE" | "PAID";
    }) => downloadCustomerOutstandingPdf(params)
  });

export const useCreateCustomerPayment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createCustomerPayment,
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["customer"] }),
        qc.invalidateQueries({ queryKey: ["sales"] }),
        qc.invalidateQueries({ queryKey: ["invoices"] }),
        qc.invalidateQueries({ queryKey: ["invoice"] }),
        qc.invalidateQueries({ queryKey: ["sales-ledger"] })
      ]);
    }
  });
};

export const useReverseCustomerPayment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: reverseCustomerPayment,
    onSuccess: async (_data, vars) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["customer"] }),
        qc.invalidateQueries({ queryKey: ["sales"] }),
        qc.invalidateQueries({ queryKey: ["invoices"] }),
        qc.invalidateQueries({ queryKey: ["invoice"] }),
        qc.invalidateQueries({ queryKey: ["sales-ledger"] }),
        qc.invalidateQueries({ queryKey: keys.summary(vars.customerId) }),
        qc.invalidateQueries({ queryKey: keys.ledger(vars.customerId) })
      ]);
    }
  });
};

export const useCreateCustomerSale = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createCustomerSale,
    onSuccess: async (_data, vars) => {
      await Promise.all([qc.invalidateQueries({ queryKey: keys.summary(vars.customerId) }), qc.invalidateQueries({ queryKey: keys.ledger(vars.customerId) })]);
    }
  });
};

export const useCreateCustomerAdjustment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createCustomerAdjustment,
    onSuccess: async (_data, vars) => {
      await Promise.all([qc.invalidateQueries({ queryKey: keys.summary(vars.customerId) }), qc.invalidateQueries({ queryKey: keys.ledger(vars.customerId) })]);
    }
  });
};

export const useCustomerSync = () => useMutation({ mutationFn: getCustomerSyncSnapshot });

export const useCustomerPaymentQueueSync = () => {
  const initializeScope = useCustomerStore((s) => s.initializeScope);
  const setLookupCache = useCustomerStore((s) => s.setLookupCache);
  const setPaymentHistoryCache = useCustomerStore((s) => s.setPaymentHistoryCache);
  const queue = useCustomerStore((s) => s.queue);
  const saleQueue = useCustomerStore((s) => s.saleQueue);
  const dequeue = useCustomerStore((s) => s.dequeuePayment);
  const updateState = useCustomerStore((s) => s.updatePaymentState);
  const dequeueSale = useCustomerStore((s) => s.dequeueSale);
  const updateSaleState = useCustomerStore((s) => s.updateSaleState);
  const paymentMutation = useCreateCustomerPayment();
  const saleMutation = useCreateCustomerSale();
  const currentUserId = useAuthStore((s) => s.user?.id);
  const tenantId = useAuthStore((s) => s.user?.tenantId);

  useEffect(() => {
    initializeScope(tenantId, currentUserId);
  }, [initializeScope, tenantId, currentUserId]);

  useEffect(() => {
    if (typeof window === "undefined" || !navigator.onLine || !tenantId || !currentUserId) return;
    void getCustomerSyncSnapshot()
      .then((snapshot) => {
        setLookupCache(
          snapshot.customers.map((c) => {
            const summary = snapshot.summaries.find((s) => s.customerId === c.id);
            return {
              id: c.id,
              name: c.name,
              mobile: c.mobile,
              gstin: c.gstin,
              district: c.district,
              status: c.status,
              outstanding: summary?.currentOutstanding ?? null,
              lastPaymentDate: summary?.lastPaymentDate ?? null
            };
          })
        );
        for (const row of snapshot.recentPayments) {
          setPaymentHistoryCache(row.customerId, [row]);
        }
      })
      .catch(() => {});
  }, [tenantId, currentUserId, setLookupCache, setPaymentHistoryCache]);

  useEffect(() => {
    if (typeof window === "undefined" || !navigator.onLine || paymentMutation.isPending || !queue.length) return;

    const run = async () => {
      for (const item of queue) {
        if (item.queuedByUserId && currentUserId && item.queuedByUserId !== currentUserId) continue;
        if (item.state === "syncing") continue;
        try {
          updateState(item.localId, "syncing");
          await paymentMutation.mutateAsync({
            customerId: item.customerId,
            amount: item.amount,
            paymentMethod: item.paymentMethod,
            paymentDate: item.paymentDate,
            notes: item.notes,
            idempotencyKey: item.localId
          });
          dequeue(item.localId);
        } catch (error) {
          const mapped = errorMapper(error);
          const guidance =
            mapped.code === "CUSTOMER_NOT_FOUND"
              ? "Customer is inactive/missing. Review customer status before retry."
              : mapped.code === "CUSTOMER_PAYMENT_AMOUNT_INVALID"
              ? "Payment amount is invalid. Edit and retry."
              : "Payment replay failed. Check connectivity or conflicts and retry.";
          updateState(item.localId, "failed", `${mapped.userMessage} ${guidance}`.trim());
          break;
        }
      }
    };

    const onlineHandler = () => void run();
    void run();
    window.addEventListener("online", onlineHandler);
    return () => window.removeEventListener("online", onlineHandler);
  }, [queue, dequeue, paymentMutation, currentUserId, updateState]);

  useEffect(() => {
    if (typeof window === "undefined" || !navigator.onLine || saleMutation.isPending || !saleQueue.length) return;

    const run = async () => {
      for (const item of saleQueue) {
        if (item.queuedByUserId && currentUserId && item.queuedByUserId !== currentUserId) continue;
        if (item.state === "syncing") continue;
        try {
          updateSaleState(item.localId, "syncing");
          await saleMutation.mutateAsync({
            customerId: item.customerId,
            totalAmount: item.totalAmount,
            receivedAmount: item.receivedAmount,
            saleDate: item.saleDate,
            paymentMethod: item.paymentMethod,
            notes: item.notes,
            idempotencyKey: item.localId
          });
          dequeueSale(item.localId);
        } catch (error) {
          const mapped = errorMapper(error);
          const guidance =
            mapped.code === "CUSTOMER_NOT_FOUND"
              ? "Customer is inactive/missing. Review customer status before retry."
              : mapped.code === "CUSTOMER_SALE_INVALID_RECEIVED_AMOUNT"
              ? "Received amount cannot exceed total sale amount."
              : "Credit sale replay failed. Check conflict and retry.";
          updateSaleState(item.localId, "failed", `${mapped.userMessage} ${guidance}`.trim());
          break;
        }
      }
    };

    const onlineHandler = () => void run();
    void run();
    window.addEventListener("online", onlineHandler);
    return () => window.removeEventListener("online", onlineHandler);
  }, [saleQueue, dequeueSale, saleMutation, currentUserId, updateSaleState]);
};
