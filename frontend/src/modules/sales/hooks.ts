"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DeliveryListParams, DispatchListParams, salesApi, SalesListParams } from "./api";
import { useAuthStore } from "@/store/auth.store";
import { useEffect } from "react";
import { useSalesStore } from "./store";

const keys = {
  sales: (params?: SalesListParams) => ["sales", JSON.stringify(params ?? {})] as const,
  sale: (saleId?: string) => ["sales", "detail", saleId ?? "none"] as const,
  dispatches: (params?: DispatchListParams) => ["dispatches", JSON.stringify(params ?? {})] as const,
  dispatch: (dispatchId?: string) => ["dispatches", "detail", dispatchId ?? "none"] as const,
  deliveries: (params?: DeliveryListParams) => ["deliveries", JSON.stringify(params ?? {})] as const,
  delivery: (deliveryId?: string) => ["deliveries", "detail", deliveryId ?? "none"] as const,
  dispatchDashboard: ["dispatch-dashboard"] as const
};

const baseQueryOptions = {
  staleTime: 30_000,
  refetchOnWindowFocus: false,
  refetchOnReconnect: true,
  retry: 1
} as const;

export function useSalesList(params?: SalesListParams) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: keys.sales(params),
    queryFn: () => salesApi.listSales(params),
    enabled: Boolean(token),
    ...baseQueryOptions
  });
}

export function useSaleById(saleId?: string) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: keys.sale(saleId),
    queryFn: () => salesApi.getSale(saleId!),
    enabled: Boolean(token && saleId),
    ...baseQueryOptions
  });
}

export function useDispatchDashboard() {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: keys.dispatchDashboard,
    queryFn: () => salesApi.getDispatchDashboard(),
    enabled: Boolean(token),
    ...baseQueryOptions
  });
}

export function useDispatchList(params?: DispatchListParams) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: keys.dispatches(params),
    queryFn: () => salesApi.listDispatches(params),
    enabled: Boolean(token),
    ...baseQueryOptions
  });
}

export function useDispatchById(dispatchId?: string) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: keys.dispatch(dispatchId),
    queryFn: () => salesApi.getDispatch(dispatchId!),
    enabled: Boolean(token && dispatchId),
    ...baseQueryOptions
  });
}

export function useDeliveryList(params?: DeliveryListParams) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: keys.deliveries(params),
    queryFn: () => salesApi.listDeliveries(params),
    enabled: Boolean(token),
    ...baseQueryOptions
  });
}

export function useDeliveryById(deliveryId?: string) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: keys.delivery(deliveryId),
    queryFn: () => salesApi.getDelivery(deliveryId!),
    enabled: Boolean(token && deliveryId),
    ...baseQueryOptions
  });
}

export function useCreateSale() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: salesApi.createSale,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["sales"] });
      await qc.invalidateQueries({ queryKey: keys.dispatchDashboard });
    }
  });
}

export function useUpdateSaleStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, payload }: { saleId: string; payload: Parameters<typeof salesApi.updateSaleStatus>[1] }) => salesApi.updateSaleStatus(saleId, payload),
    onSuccess: async (row: any) => {
      await qc.invalidateQueries({ queryKey: ["sales"] });
      if (row?.id) await qc.invalidateQueries({ queryKey: keys.sale(row.id) });
      await qc.invalidateQueries({ queryKey: keys.dispatchDashboard });
    }
  });
}

export function useCreateDispatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: salesApi.createDispatch,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["sales"] });
      await qc.invalidateQueries({ queryKey: keys.dispatchDashboard });
    }
  });
}

export function useUpdateDispatchStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ dispatchId, payload }: { dispatchId: string; payload: Parameters<typeof salesApi.updateDispatchStatus>[1] }) =>
      salesApi.updateDispatchStatus(dispatchId, payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["sales"] });
      await qc.invalidateQueries({ queryKey: keys.dispatchDashboard });
    }
  });
}

export function useCreateDelivery() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: salesApi.createDelivery,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["sales"] });
      await qc.invalidateQueries({ queryKey: keys.dispatchDashboard });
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
    const pending = queue
      .filter((row) => row.scopeKey === scopeKey && (row.state === "pending" || row.state === "failed"))
      .sort((a, b) => a.createdAt - b.createdAt);
    if (!pending.length) return;

    let cancelled = false;
    const process = async () => {
      for (const item of pending) {
        if (cancelled) return;
        try {
          updateState(item.localId, "syncing");
          if (item.kind === "sale") await salesApi.createSale(item.payload);
          if (item.kind === "dispatch") await salesApi.createDispatch(item.payload);
          if (item.kind === "delivery") await salesApi.createDelivery(item.payload);
          if (item.kind === "sale-status") {
            await salesApi.updateSaleStatus(String(item.payload.saleId), {
              salesStatus: item.payload.salesStatus as any,
              idempotencyKey: String(item.payload.idempotencyKey),
              expectedStatusVersion: item.payload.expectedStatusVersion as number | undefined
            });
          }
          if (item.kind === "dispatch-status") {
            await salesApi.updateDispatchStatus(String(item.payload.dispatchId), {
              dispatchStatus: item.payload.dispatchStatus as any,
              idempotencyKey: String(item.payload.idempotencyKey),
              expectedStatusVersion: item.payload.expectedStatusVersion as number | undefined
            });
          }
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
  return queue
    .filter((row) => row.scopeKey === scopeKey)
    .map((row) => `${row.localId}:${row.state}`)
    .join("|");
}
