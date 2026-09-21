import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { productionApi, type ProductionHistoryFilters } from "./api";
import { useProductionStore } from "./store";
import { productionReplayApi, replayQueue } from "./replay";
import { useAuthStore } from "@/store/auth.store";

export const productionKeys = {
  all: ["production"] as const,
  productions: () => [...productionKeys.all, "productions"] as const,
  productionList: (filters: Record<string, any>) => [...productionKeys.productions(), { filters }] as const,
  productionDetail: (id: string) => [...productionKeys.productions(), "detail", id] as const,
  finishedStock: () => [...productionKeys.all, "finishedStock"] as const,
  finishedStockList: (filters: Record<string, any>) => [...productionKeys.finishedStock(), { filters }] as const,
  ledger: () => [...productionKeys.all, "ledger"] as const,
  ledgerList: (filters: Record<string, any>) => [...productionKeys.ledger(), { filters }] as const,
  labour: () => [...productionKeys.all, "labour"] as const,
  labourList: (filters: Record<string, any>) => [...productionKeys.labour(), { filters }] as const,
  dashboard: () => [...productionKeys.all, "dashboard"] as const,
  dashboardSummary: (filters: Record<string, any>) => [...productionKeys.dashboard(), { filters }] as const,
  recipes: () => [...productionKeys.all, "recipes"] as const,
  recipeList: (filters: Record<string, any>) => [...productionKeys.recipes(), { filters }] as const,
};

export function useProductions(filters: ProductionHistoryFilters) {
  return useQuery({
    queryKey: productionKeys.productionList(filters),
    queryFn: () => productionApi.listProductions(filters),
  });
}

export function useProductionDetail(id?: string) {
  return useQuery({
    queryKey: id ? productionKeys.productionDetail(id) : [...productionKeys.productions(), "detail", "none"],
    enabled: !!id,
    queryFn: () => productionApi.getProductionById(id as string),
  });
}

export function useFinishedStock(filters: { plantId?: string; brickSizeId?: string; search?: string; page?: number; pageSize?: number }) {
  const finishedStockCache = useProductionStore((s) => s.finishedStockCache);
  const lastFinishedStockSyncAt = useProductionStore((s) => s.lastFinishedStockSyncAt);
  const setFinishedStockCache = useProductionStore((s) => s.setFinishedStockCache);
  const query = useQuery({
    queryKey: productionKeys.finishedStockList(filters),
    queryFn: () => productionApi.listFinishedStock(filters),
    retry: 1
  });

  useEffect(() => {
    if (query.data) setFinishedStockCache(query.data);
  }, [query.data, setFinishedStockCache]);

  const data = query.data ?? (query.isError ? finishedStockCache : undefined);
  const isCachedFallback = query.isError && finishedStockCache.length > 0;

  return { ...query, data, isCachedFallback, lastFinishedStockSyncAt };
}

export function useProductionLedger(filters: {
  page?: number;
  pageSize?: number;
  plantId?: string;
  brickSizeId?: string;
  ledgerType?: "PRODUCTION_IN" | "DAMAGE_OUT" | "ADJUSTMENT";
  search?: string;
}) {
  const productionLedgerCache = useProductionStore((s) => s.productionLedgerCache);
  const lastProductionLedgerSyncAt = useProductionStore((s) => s.lastProductionLedgerSyncAt);
  const setProductionLedgerCache = useProductionStore((s) => s.setProductionLedgerCache);
  const query = useQuery({
    queryKey: productionKeys.ledgerList(filters),
    queryFn: () => productionApi.listProductionLedger(filters),
    retry: 1
  });

  useEffect(() => {
    if (query.data) setProductionLedgerCache(query.data);
  }, [query.data, setProductionLedgerCache]);

  const data = query.data ?? (query.isError ? productionLedgerCache : undefined);
  const isCachedFallback = query.isError && productionLedgerCache.length > 0;

  return { ...query, data, isCachedFallback, lastProductionLedgerSyncAt };
}

export function useLabourEntries(filters: {
  page?: number;
  pageSize?: number;
  plantId?: string;
  productionId?: string;
  contractorName?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: productionKeys.labourList(filters),
    queryFn: () => productionApi.listLabourEntries(filters),
  });
}

export function useLabourSummary(filters: { plantId?: string; productionId?: string; contractorName?: string }) {
  return useQuery({
    queryKey: [...productionKeys.labour(), "summary", filters],
    queryFn: () => productionApi.getLabourSummary(filters),
  });
}

export function useProductionDashboardSummary(filters: { plantId?: string; fromDate?: string; toDate?: string; preset?: "TODAY" | "WEEK" | "MONTH" }) {
  const productionDashboardCache = useProductionStore((s) => s.productionDashboardCache);
  const lastProductionDashboardSyncAt = useProductionStore((s) => s.lastProductionDashboardSyncAt);
  const setProductionDashboardCache = useProductionStore((s) => s.setProductionDashboardCache);
  const query = useQuery({
    queryKey: productionKeys.dashboardSummary(filters),
    queryFn: () => productionApi.getProductionDashboardSummary(filters),
    retry: 1
  });

  useEffect(() => {
    if (query.data) setProductionDashboardCache(query.data);
  }, [query.data, setProductionDashboardCache]);

  const data = query.data ?? (query.isError ? productionDashboardCache ?? undefined : undefined);
  const isCachedFallback = query.isError && !!productionDashboardCache;
  return { ...query, data, isCachedFallback, lastProductionDashboardSyncAt };
}

export function useProductionRecipes(filters: { brickSizeId?: string }) {
  return useQuery({
    queryKey: productionKeys.recipeList(filters),
    queryFn: async () => {
      const data = await productionApi.listProductionRecipes(filters);
      return Array.isArray(data) ? data : data.items;
    },
  });
}

export function useProductionRecipeManagementList(filters: {
  page: number;
  pageSize: number;
  search?: string;
  brickSizeId?: string;
  isDefault?: boolean;
  isActive?: boolean;
}) {
  return useQuery({
    queryKey: productionKeys.recipeList(filters),
    queryFn: async () => {
      const data = await productionApi.listProductionRecipes(filters);
      if (Array.isArray(data)) {
        return {
          items: data,
          page: 1,
          pageSize: data.length,
          total: data.length,
          totalPages: 1
        };
      }
      return data;
    }
  });
}

export function useProductionRecipeDetail(recipeId?: string) {
  return useQuery({
    queryKey: [...productionKeys.recipes(), "detail", recipeId],
    enabled: !!recipeId,
    queryFn: () => productionApi.getProductionRecipeById(recipeId as string)
  });
}

export function useProductionOfflineSync() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const sessionId = useAuthStore((s) => s.sessionId);
  const {
    productionQueue,
    labourQueue,
    damageQueue,
    setProductionQueue,
    setLabourQueue,
    setDamageQueue,
    setSyncStatus,
  } = useProductionStore();
  const currentReplayContext = user && sessionId ? { tenantId: user.tenantId, userId: user.id, sessionId } : null;

  useEffect(() => {
    let isSyncing = false;

    const syncInterval = setInterval(async () => {
      if (isSyncing) return;
      if (!navigator.onLine) {
        setSyncStatus({ syncHealth: "Offline" });
        return;
      }

      const pendingProduction = productionQueue.filter((item) => item.meta.state === "pending" || item.meta.state === "failed");
      const pendingLabour = labourQueue.filter((item) => item.meta.state === "pending" || item.meta.state === "failed");
      const pendingDamage = damageQueue.filter((item) => item.meta.state === "pending" || item.meta.state === "failed");

      if (!pendingProduction.length && !pendingLabour.length && !pendingDamage.length) {
        setSyncStatus({ syncHealth: "Healthy" });
        return;
      }

      isSyncing = true;
      try {
        let hasErrors = false;

        if (pendingProduction.length > 0) {
          const result = await replayQueue({
            queue: productionQueue,
            shouldReplay: (item) =>
              (item.meta.state === "pending" || item.meta.state === "failed") &&
              !!currentReplayContext &&
              !!item.replayContext &&
              item.replayContext.tenantId === currentReplayContext.tenantId &&
              item.replayContext.userId === currentReplayContext.userId &&
              item.replayContext.sessionId === currentReplayContext.sessionId,
            send: productionReplayApi.production,
            setQueue: setProductionQueue
          });
          hasErrors = hasErrors || result.hasErrors;
        }

        if (pendingLabour.length > 0) {
          const result = await replayQueue({
            queue: labourQueue,
            shouldReplay: (item) =>
              (item.meta.state === "pending" || item.meta.state === "failed") &&
              !!currentReplayContext &&
              !!item.replayContext &&
              item.replayContext.tenantId === currentReplayContext.tenantId &&
              item.replayContext.userId === currentReplayContext.userId &&
              item.replayContext.sessionId === currentReplayContext.sessionId,
            send: productionReplayApi.labour,
            setQueue: setLabourQueue
          });
          hasErrors = hasErrors || result.hasErrors;
        }

        if (pendingDamage.length > 0) {
          const result = await replayQueue({
            queue: damageQueue,
            shouldReplay: (item) =>
              (item.meta.state === "pending" || item.meta.state === "failed") &&
              !!currentReplayContext &&
              !!item.replayContext &&
              item.replayContext.tenantId === currentReplayContext.tenantId &&
              item.replayContext.userId === currentReplayContext.userId &&
              item.replayContext.sessionId === currentReplayContext.sessionId,
            send: productionReplayApi.damage,
            setQueue: setDamageQueue
          });
          hasErrors = hasErrors || result.hasErrors;
        }

        const now = new Date().toISOString();
        if (hasErrors) {
          setSyncStatus({ lastSyncAt: now, syncHealth: "Failing" });
        } else {
          setSyncStatus({ lastSyncAt: now, lastSyncSuccessAt: now, syncHealth: "Healthy" });
          void queryClient.invalidateQueries({ queryKey: productionKeys.all });
        }
      } finally {
        isSyncing = false;
      }
    }, 10000);

    return () => clearInterval(syncInterval);
  }, [productionQueue, labourQueue, damageQueue, setProductionQueue, setLabourQueue, setDamageQueue, setSyncStatus, queryClient, currentReplayContext]);
}
