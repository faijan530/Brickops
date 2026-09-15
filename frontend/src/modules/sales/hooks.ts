"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { InvoiceListParams, salesApi, SalesLedgerListParams, SalesListParams, UpdateInvoiceProfilePayload } from "./api";
import { useAuthStore } from "@/store/auth.store";
import { useEffect } from "react";
import { useSalesStore } from "./store";

const keys = {
  sales: (params?: SalesListParams) => ["sales", JSON.stringify(params ?? {})] as const,
  sale: (saleId?: string) => ["sales", "detail", saleId ?? "none"] as const,
  invoice: (saleId?: string) => ["invoice", saleId ?? "none"] as const,
  invoices: (params?: InvoiceListParams) => ["invoices", JSON.stringify(params ?? {})] as const,
  invoiceProfile: (plantId?: string) => ["invoice-profile", plantId ?? "none"] as const,
  salesLedger: (saleId?: string, params?: SalesLedgerListParams) => ["sales-ledger", saleId ?? "none", JSON.stringify(params ?? {})] as const
};

const baseQueryOptions = { staleTime: 30_000, refetchOnWindowFocus: false, refetchOnReconnect: true, retry: 1 } as const;

export function useSalesList(params?: SalesListParams) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: keys.sales(params),
    queryFn: () => salesApi.listSales(params),
    enabled: Boolean(token),
    placeholderData: keepPreviousData,
    ...baseQueryOptions
  });
}

export function useSaleById(saleId?: string) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({ queryKey: keys.sale(saleId), queryFn: () => salesApi.getSale(saleId!), enabled: Boolean(token && saleId), ...baseQueryOptions });
}

export function useInvoiceBySaleId(saleId?: string) {
  const token = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const setInvoiceCache = useSalesStore((s) => s.setInvoiceCache);
  const scopeSaleKey = user && saleId ? `${user.tenantId}:${user.id}:${saleId}` : undefined;
  const query = useQuery({
    queryKey: keys.invoice(saleId),
    queryFn: () => salesApi.getInvoice(saleId!),
    enabled: Boolean(token && saleId),
    ...baseQueryOptions
  });
  useEffect(() => {
    if (query.data && scopeSaleKey) setInvoiceCache(scopeSaleKey, query.data);
  }, [query.data, scopeSaleKey, setInvoiceCache]);
  return query;
}

export function useInvoiceList(params?: InvoiceListParams) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: keys.invoices(params),
    queryFn: () => salesApi.listInvoices(params),
    enabled: Boolean(token),
    placeholderData: keepPreviousData,
    ...baseQueryOptions
  });
}

export function useInvoiceProfile(plantId?: string) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: keys.invoiceProfile(plantId),
    queryFn: () => salesApi.getInvoiceProfile(plantId!),
    enabled: Boolean(token && plantId),
    ...baseQueryOptions
  });
}

export function useUpdateInvoiceProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateInvoiceProfilePayload) => salesApi.updateInvoiceProfile(payload),
    onSuccess: async (row) => {
      await qc.invalidateQueries({ queryKey: keys.invoiceProfile(row.plantId) });
    }
  });
}

export function useSalesLedgerBySaleId(saleId?: string, params?: SalesLedgerListParams) {
  const token = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const setLedgerCache = useSalesStore((s) => s.setLedgerCache);
  const scopeSaleKey = user && saleId ? `${user.tenantId}:${user.id}:${saleId}` : undefined;
  const query = useQuery({
    queryKey: keys.salesLedger(saleId, params),
    queryFn: () => salesApi.getSalesLedger(saleId!, params),
    enabled: Boolean(token && saleId),
    ...baseQueryOptions
  });
  useEffect(() => {
    if (query.data?.rows && scopeSaleKey) setLedgerCache(scopeSaleKey, query.data.rows);
  }, [query.data, scopeSaleKey, setLedgerCache]);
  return query;
}

export function useCreateSale() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: salesApi.createSale, onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["sales"] }); } });
}

export function useDownloadSalesReportPdf() {
  return useMutation({
    mutationFn: (params?: Omit<SalesListParams, "page" | "pageSize">) => salesApi.downloadSalesReportPdf(params)
  });
}

export function useCancelSale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, payload }: { saleId: string; payload: { idempotencyKey: string } }) => salesApi.cancelSale(saleId, payload),
    onSuccess: async (row: any) => {
      await qc.invalidateQueries({ queryKey: ["sales"] });
      if (row?.id) {
        await qc.invalidateQueries({ queryKey: keys.sale(row.id) });
        await qc.invalidateQueries({ queryKey: keys.invoice(row.id) });
        await qc.invalidateQueries({ queryKey: ["sales-ledger", row.id] });
      }
    }
  });
}

export function useFinishedStockAvailability(plantId?: string, brickSizeIds?: string[]) {
  const token = useAuthStore((s) => s.accessToken);
  const normalizedIds = (brickSizeIds ?? []).filter(Boolean);
  return useQuery({
    queryKey: ["finished-stock", "availability", plantId ?? "none", normalizedIds.join(",")],
    queryFn: () => salesApi.getFinishedStockAvailability(plantId!, normalizedIds),
    enabled: Boolean(token && plantId && normalizedIds.length > 0),
    staleTime: 10_000,
    refetchOnWindowFocus: false,
    retry: 1
  });
}

export function useSalesReplayWorker() {
  const user = useAuthStore((s) => s.user);
  const queue = useSalesStore((s) => s.queue);
  const updateState = useSalesStore((s) => s.updateState);
  const dequeue = useSalesStore((s) => s.dequeue);
  const scopeKey = user ? `${user.tenantId}:${user.id}` : "anonymous";

  useEffect(() => {
    if (!user) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const pending = queue.filter((row) => row.scopeKey === scopeKey && (row.state === "pending" || row.state === "failed")).sort((a, b) => a.createdAt - b.createdAt);
    if (!pending.length) return;

    let cancelled = false;
    const process = async () => {
      for (const item of pending) {
        if (cancelled) return;
        try {
          updateState(item.localId, "syncing");
          if (item.kind === "sale") await salesApi.createSale(item.payload);
          if (item.kind === "sale-cancel") await salesApi.cancelSale(String(item.payload.saleId), { idempotencyKey: String(item.payload.idempotencyKey) });
          dequeue(item.localId);
        } catch (error: any) {
          updateState(item.localId, "failed", error?.userMessage ?? error?.message ?? "Sync failed");
        }
      }
    };
    void process();
    return () => {
      cancelled = true;
    };
  }, [dequeue, pendingKey(queue, scopeKey), scopeKey, updateState, user]);
}

function pendingKey(queue: Array<{ scopeKey: string; localId: string; state: string }>, scopeKey: string) {
  return queue.filter((row) => row.scopeKey === scopeKey).map((row) => `${row.localId}:${row.state}`).join("|");
}
