"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createAdjustment, createPurchase, deletePurchase, listLedger, listLowStock, listPurchases, listStocks, stockSummary, syncInventorySnapshot, updateLowStockThreshold, updateMaterialRate } from "./api";
import { useInventoryStore } from "./store";
import { useAuthStore } from "@/store/auth.store";

const keys = {
  stocks: ["inventory", "stocks"] as const,
  stockSummary: ["inventory", "stock-summary"] as const,
  purchases: ["inventory", "purchases"] as const,
  ledger: ["inventory", "ledger"] as const,
  lowStock: ["inventory", "low-stock"] as const
};

export const useStocks = (params?: { plantId?: string; lowOnly?: boolean }) => {
  const setCachedStocks = useInventoryStore((s) => s.setCachedStocks);
  const query = useQuery({
    queryKey: [...keys.stocks, params ?? {}],
    queryFn: () => listStocks(params),
    placeholderData: (previousData) => previousData
  });
  useEffect(() => {
    if (query.data) setCachedStocks(query.data);
  }, [query.data, setCachedStocks]);
  return query;
};
export const useStockSummary = (params?: { plantId?: string }) =>
  useQuery({ queryKey: [...keys.stockSummary, params ?? {}], queryFn: () => stockSummary(params), placeholderData: (previousData) => previousData });
export const usePurchases = (params?: { plantId?: string; page?: number; pageSize?: number }) =>
  useQuery({ queryKey: [...keys.purchases, params ?? {}], queryFn: () => listPurchases(params), placeholderData: (previousData) => previousData });
export const useLedger = (params?: { plantId?: string; materialId?: string; ledgerType?: "PURCHASE_IN" | "PRODUCTION_OUT" | "ADJUSTMENT" | "DAMAGE"; page?: number; pageSize?: number }) => {
  const setCachedLedger = useInventoryStore((s) => s.setCachedLedger);
  const query = useQuery({
    queryKey: [...keys.ledger, params ?? {}],
    queryFn: () => listLedger(params),
    placeholderData: (previousData) => previousData
  });
  useEffect(() => {
    if (query.data) setCachedLedger(query.data);
  }, [query.data, setCachedLedger]);
  return query;
};
export const useLowStock = (params?: { plantId?: string }) => {
  const setCachedLowStock = useInventoryStore((s) => s.setCachedLowStock);
  const query = useQuery({ queryKey: [...keys.lowStock, params ?? {}], queryFn: () => listLowStock(params), placeholderData: (previousData) => previousData });
  useEffect(() => {
    if (query.data) setCachedLowStock(query.data);
  }, [query.data, setCachedLowStock]);
  return query;
};

export const useCreatePurchase = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createPurchase,
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.stocks }),
        qc.invalidateQueries({ queryKey: keys.stockSummary }),
        qc.invalidateQueries({ queryKey: keys.purchases }),
        qc.invalidateQueries({ queryKey: keys.ledger }),
        qc.invalidateQueries({ queryKey: keys.lowStock })
      ]);
    }
  });
};
export const useCreateAdjustment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createAdjustment,
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.stocks }),
        qc.invalidateQueries({ queryKey: keys.ledger }),
        qc.invalidateQueries({ queryKey: keys.lowStock })
      ]);
    }
  });
};

export const useUpdateLowStockThreshold = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateLowStockThreshold,
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.stocks }),
        qc.invalidateQueries({ queryKey: keys.stockSummary }),
        qc.invalidateQueries({ queryKey: keys.lowStock })
      ]);
    }
  });
};
export const useInventorySync = () => {
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const setCachedStocks = useInventoryStore((s) => s.setCachedStocks);
  return useMutation({
    mutationFn: () => syncInventorySnapshot(activePlantId ? { plantId: activePlantId } : undefined),
    onSuccess: (data) => setCachedStocks(data.stocks)
  });
};

export const useInventoryOfflineSync = (enabled = true) => {
  const purchaseQueue = useInventoryStore((s) => s.purchaseQueue);
  const adjustmentQueue = useInventoryStore((s) => s.adjustmentQueue);
  const initializeScope = useInventoryStore((s) => s.initializeScope);
  const dequeuePurchase = useInventoryStore((s) => s.dequeuePurchase);
  const dequeueAdjustment = useInventoryStore((s) => s.dequeueAdjustment);
  const updatePurchaseState = useInventoryStore((s) => s.updatePurchaseState);
  const updateAdjustmentState = useInventoryStore((s) => s.updateAdjustmentState);
  const markSync = useInventoryStore((s) => s.markSync);
  const createPurchaseMutation = useCreatePurchase();
  const createAdjustmentMutation = useCreateAdjustment();
  const tenantId = useAuthStore((s) => s.user?.tenantId);
  const userId = useAuthStore((s) => s.user?.id);

  useEffect(() => {
    initializeScope(tenantId, userId);
  }, [initializeScope, tenantId, userId]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const run = async () => {
      if (!navigator.onLine) {
        markSync("offline");
        return;
      }
      if (createPurchaseMutation.isPending || createAdjustmentMutation.isPending) return;
      for (const entry of purchaseQueue) {
        if (entry.meta.state === "syncing") continue;
        try {
          updatePurchaseState(entry.localId, "syncing");
          await createPurchaseMutation.mutateAsync(entry.payload as Parameters<typeof createPurchase>[0]);
          updatePurchaseState(entry.localId, "synced");
          dequeuePurchase(entry.localId);
          markSync("success");
        } catch {
          updatePurchaseState(entry.localId, "failed", "Purchase replay failed. Tap retry after fixing network/data.");
          markSync("failure");
          break;
        }
      }
      for (const entry of adjustmentQueue) {
        if (entry.meta.state === "syncing") continue;
        try {
          updateAdjustmentState(entry.localId, "syncing");
          await createAdjustmentMutation.mutateAsync(entry.payload as Parameters<typeof createAdjustment>[0]);
          updateAdjustmentState(entry.localId, "synced");
          dequeueAdjustment(entry.localId);
          markSync("success");
        } catch {
          updateAdjustmentState(entry.localId, "failed", "Adjustment replay failed. Tap retry after fixing network/data.");
          markSync("failure");
          break;
        }
      }
    };
    const onOnline = () => void run();
    void run();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [
    enabled,
    purchaseQueue,
    adjustmentQueue,
    dequeuePurchase,
    dequeueAdjustment,
    updatePurchaseState,
    updateAdjustmentState,
    createPurchaseMutation,
    createAdjustmentMutation,
    markSync
  ]);
};

export const useDeletePurchase = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deletePurchase,
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.stocks }),
        qc.invalidateQueries({ queryKey: keys.stockSummary }),
        qc.invalidateQueries({ queryKey: keys.purchases }),
        qc.invalidateQueries({ queryKey: keys.ledger }),
        qc.invalidateQueries({ queryKey: keys.lowStock }),
        qc.invalidateQueries({ queryKey: ["vendor"] })
      ]);
    }
  });
};

export const useUpdateMaterialRate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateMaterialRate,
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: keys.stocks }),
        qc.invalidateQueries({ queryKey: keys.stockSummary }),
        qc.invalidateQueries({ queryKey: keys.lowStock }),
        qc.invalidateQueries({ queryKey: ["dashboard"] }),
        qc.invalidateQueries({ queryKey: ["reports"] })
      ]);
    }
  });
};
