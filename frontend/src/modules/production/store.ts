import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useAuthStore } from "@/store/auth.store";
import type { ProductionDashboardSummaryDto } from "./api";


export type OfflineMeta = {
  createdAt: string;
  state: "pending" | "syncing" | "synced" | "failed";
  lastError: string | null;
  retryCount: number;
};

export type ReplayContext = {
  tenantId: string;
  userId: string;
  sessionId: string;
};

export type ProductionEntryPayload = {
  localId: string;
  meta: OfflineMeta;
  replayContext?: ReplayContext;
  data: {
    plantId: string;
    brickSizeId: string;
    productionDate: string;
    shift?: string;
    machineId?: string;
    shiftId?: string;
    supervisorUserId?: string;
    plannedQuantity?: number;
    quantityProduced: number;
    notes?: string;
    recipeId?: string;
    recipeName?: string;
    recipeVersion?: number;
    idempotencyKey: string;
    materialConsumptions: Array<{ materialId: string; unitId: string; quantityConsumed: number; calculatedQuantity?: number; isOverridden?: boolean; overrideReason?: string }>;
  };
};

export type LabourEntryPayload = {
  localId: string;
  meta: OfflineMeta;
  replayContext?: ReplayContext;
  data: {
    plantId: string;
    productionId?: string;
    contractorName?: string;
    labourGroupName: string;
    workerCount: number;
    workDate: string;
    wageAmount: number;
    notes?: string;
    idempotencyKey: string;
  };
};

export type DamageEntryPayload = {
  localId: string;
  meta: OfflineMeta;
  replayContext?: ReplayContext;
  data: {
    plantId: string;
    brickSizeId: string;
    quantity: number;
    reason: "DRYING_DAMAGE" | "RAIN_DAMAGE" | "PRODUCTION_DEFECT" | "TRANSPORT_DAMAGE" | "OTHER";
    notes?: string;
    idempotencyKey: string;
  };
};

interface ProductionStore {
  productionQueue: ProductionEntryPayload[];
  labourQueue: LabourEntryPayload[];
  damageQueue: DamageEntryPayload[];
  finishedStockCache: Array<{
    id: string;
    plantId: string;
    brickSizeId: string;
    availableQuantity: string;
    damagedQuantity: string;
    updatedAt: string;
    plant?: { id: string; name: string };
    brickSize?: { id: string; name: string; sizeLabel: string };
  }>;
  productionLedgerCache: Array<{
    id: string;
    plantId: string;
    brickSizeId: string;
    ledgerType: string;
    referenceType: string;
    referenceId: string;
    quantity: string;
    balanceAfter: string;
    notes: string | null;
    createdAt: string;
    plant?: { id: string; name: string };
    brickSize?: { id: string; name: string; sizeLabel: string };
    createdByUser?: { id: string; fullName: string };
  }>;
  lastFinishedStockSyncAt: string | null;
  lastProductionLedgerSyncAt: string | null;
  productionDashboardCache: ProductionDashboardSummaryDto | null;
  lastProductionDashboardSyncAt: string | null;
  lastSyncAt: string | null;
  lastSyncSuccessAt: string | null;
  syncHealth: "Healthy" | "Degraded" | "Failing" | "Offline";

  queueProduction: (data: Omit<ProductionEntryPayload["data"], "idempotencyKey">) => void;
  queueLabour: (data: Omit<LabourEntryPayload["data"], "idempotencyKey">) => void;
  queueDamage: (data: Omit<DamageEntryPayload["data"], "idempotencyKey">) => void;

  setProductionQueue: (queue: ProductionEntryPayload[]) => void;
  setLabourQueue: (queue: LabourEntryPayload[]) => void;
  setDamageQueue: (queue: DamageEntryPayload[]) => void;
  clearAllQueues: () => void;
  setFinishedStockCache: (rows: ProductionStore["finishedStockCache"]) => void;
  setProductionLedgerCache: (rows: ProductionStore["productionLedgerCache"]) => void;
  setProductionDashboardCache: (value: ProductionDashboardSummaryDto) => void;
  
  setSyncStatus: (status: { lastSyncAt?: string; lastSyncSuccessAt?: string; syncHealth?: "Healthy" | "Degraded" | "Failing" | "Offline" }) => void;
}

export const useProductionStore = create<ProductionStore>()(
  persist(
    (set) => ({
      productionQueue: [],
      labourQueue: [],
      damageQueue: [],
      finishedStockCache: [],
      productionLedgerCache: [],
      lastFinishedStockSyncAt: null,
      lastProductionLedgerSyncAt: null,
      productionDashboardCache: null,
      lastProductionDashboardSyncAt: null,
      lastSyncAt: null,
      lastSyncSuccessAt: null,
      syncHealth: "Healthy",

      queueProduction: (data) =>
        set((state) => {
          const auth = useAuthStore.getState();
          return {
            productionQueue: [
              ...state.productionQueue,
              {
                localId: crypto.randomUUID(),
                meta: { createdAt: new Date().toISOString(), state: "pending", lastError: null, retryCount: 0 },
                replayContext: auth.user && auth.sessionId ? { tenantId: auth.user.tenantId, userId: auth.user.id, sessionId: auth.sessionId } : undefined,
                data: { ...data, idempotencyKey: crypto.randomUUID() }
              }
            ]
          };
        }),

      queueLabour: (data) =>
        set((state) => {
          const auth = useAuthStore.getState();
          return {
            labourQueue: [
              ...state.labourQueue,
              {
                localId: crypto.randomUUID(),
                meta: { createdAt: new Date().toISOString(), state: "pending", lastError: null, retryCount: 0 },
                replayContext: auth.user && auth.sessionId ? { tenantId: auth.user.tenantId, userId: auth.user.id, sessionId: auth.sessionId } : undefined,
                data: { ...data, idempotencyKey: crypto.randomUUID() }
              }
            ]
          };
        }),

      queueDamage: (data) =>
        set((state) => {
          const auth = useAuthStore.getState();
          return {
            damageQueue: [
              ...state.damageQueue,
              {
                localId: crypto.randomUUID(),
                meta: { createdAt: new Date().toISOString(), state: "pending", lastError: null, retryCount: 0 },
                replayContext: auth.user && auth.sessionId ? { tenantId: auth.user.tenantId, userId: auth.user.id, sessionId: auth.sessionId } : undefined,
                data: { ...data, idempotencyKey: crypto.randomUUID() }
              }
            ]
          };
        }),

      setProductionQueue: (queue) => set({ productionQueue: queue }),
      setLabourQueue: (queue) => set({ labourQueue: queue }),
      setDamageQueue: (queue) => set({ damageQueue: queue }),
      clearAllQueues: () => set({ productionQueue: [], labourQueue: [], damageQueue: [] }),
      setFinishedStockCache: (rows) => set({ finishedStockCache: rows, lastFinishedStockSyncAt: new Date().toISOString() }),
      setProductionLedgerCache: (rows) => set({ productionLedgerCache: rows, lastProductionLedgerSyncAt: new Date().toISOString() }),
      setProductionDashboardCache: (value) => set({ productionDashboardCache: value, lastProductionDashboardSyncAt: new Date().toISOString() }),

      setSyncStatus: (status) => set((state) => ({ ...state, ...status }))
    }),
    {
      name: "brickops-production-store",
      version: 1,
    }
  )
);
