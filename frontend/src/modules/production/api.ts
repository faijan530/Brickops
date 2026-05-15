import { apiClient as api } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export interface ProductionDto {
  id: string;
  plantId: string;
  brickSizeId: string;
  productionDate: string;
  shift: string | null;
  quantityProduced: string;
  notes: string | null;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
  plant?: { id: string; name: string };
  brickSize?: { id: string; name: string; sizeLabel: string };
  materialConsumptions?: ProductionMaterialConsumptionDto[];
}

export interface ProductionMaterialConsumptionDto {
  id: string;
  productionId: string;
  materialId: string;
  unitId: string;
  quantityConsumed: string;
  material?: { id: string; name: string };
  unit?: { id: string; name: string; code: string };
}

export interface FinishedGoodsStockDto {
  id: string;
  plantId: string;
  brickSizeId: string;
  availableQuantity: string;
  damagedQuantity: string;
  updatedAt: string;
  plant?: { id: string; name: string };
  brickSize?: { id: string; name: string; sizeLabel: string };
}
export interface FinishedGoodsStockSummaryDto {
  brickSizeId: string;
  _sum: { availableQuantity: string | null; damagedQuantity: string | null };
}

export interface ProductionLedgerDto {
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
}

export interface LabourEntryDto {
  id: string;
  plantId: string;
  productionId?: string | null;
  contractorName?: string | null;
  labourGroupName: string;
  workerCount: number;
  workDate: string;
  wageAmount: string;
  notes: string | null;
  idempotencyKey: string;
  createdAt: string;
  plant?: { id: string; name: string };
}

export interface DamagedBrickDto {
  id: string;
  plantId: string;
  brickSizeId: string;
  quantity: string;
  reason: string;
  notes: string | null;
  idempotencyKey: string;
  createdAt: string;
}

export interface ProductionDashboardSummaryDto {
  filters: {
    plantId: string | null;
    fromDate: string;
    toDate: string;
    preset: "TODAY" | "WEEK" | "MONTH" | "CUSTOM";
  };
  todayProduction: string;
  rangeProduction: {
    totalQuantityProduced: string;
    plantWise: Array<{ plantId: string; plantName: string; quantityProduced: string }>;
  };
  damagedStockSummary: {
    totalDamaged: string;
    plantWise: Array<{ plantId: string; plantName: string; damagedQuantity: string }>;
  };
  finishedStockSummary: {
    totalAvailable: string;
    totalDamaged: string;
    plantWise: Array<{ plantId: string; plantName: string; availableQuantity: string; damagedQuantity: string }>;
  };
  labourCostSummary: {
    totalWageAmount: string;
    totalWorkerCount: number;
    totalEntries: number;
    plantWise: Array<{ plantId: string; plantName: string; wageAmount: string; workerCount: number; entryCount: number }>;
  };
}

export const productionApi = {
  createProduction: async (data: {
    plantId: string;
    brickSizeId: string;
    productionDate: string;
    shift?: string;
    quantityProduced: number;
    notes?: string;
    idempotencyKey: string;
    materialConsumptions: Array<{ materialId: string; unitId: string; quantityConsumed: number }>;
  }): Promise<{ data: ProductionDto; reused?: boolean }> => {
    const res = await api.post<ApiResponse<ProductionDto>>("/productions", data);
    return res.data;
  },

  listProductions: async (params?: { page?: number; pageSize?: number; plantId?: string }): Promise<ProductionDto[]> => {
    const res = await api.get<ApiResponse<ProductionDto[]>>("/productions", { params });
    return res.data.data;
  },

  listFinishedStock: async (params?: { plantId?: string; brickSizeId?: string; search?: string; page?: number; pageSize?: number }): Promise<FinishedGoodsStockDto[]> => {
    const res = await api.get<ApiResponse<FinishedGoodsStockDto[]>>("/finished-stock", { params });
    return res.data.data;
  },
  getFinishedStockSummary: async (params?: { plantId?: string }): Promise<FinishedGoodsStockSummaryDto[]> => {
    const res = await api.get<ApiResponse<FinishedGoodsStockSummaryDto[]>>("/finished-stock/summary", { params });
    return res.data.data;
  },

  listProductionLedger: async (params?: {
    page?: number;
    pageSize?: number;
    plantId?: string;
    brickSizeId?: string;
    ledgerType?: "PRODUCTION_IN" | "DAMAGE_OUT" | "ADJUSTMENT";
    search?: string;
  }): Promise<ProductionLedgerDto[]> => {
    const res = await api.get<ApiResponse<ProductionLedgerDto[]>>("/production-ledger", { params });
    return res.data.data;
  },

  createLabourEntry: async (data: {
    plantId: string;
    productionId?: string;
    contractorName?: string;
    labourGroupName: string;
    workerCount: number;
    workDate: string;
    wageAmount: number;
    notes?: string;
    idempotencyKey: string;
  }): Promise<{ data: LabourEntryDto; reused?: boolean }> => {
    const res = await api.post<ApiResponse<LabourEntryDto>>("/labour-entries", data);
    return res.data;
  },

  listLabourEntries: async (params?: {
    page?: number;
    pageSize?: number;
    plantId?: string;
    productionId?: string;
    contractorName?: string;
    search?: string;
  }): Promise<LabourEntryDto[]> => {
    const res = await api.get<ApiResponse<LabourEntryDto[]>>("/labour-entries", { params });
    return res.data.data;
  },
  getLabourSummary: async (params?: { plantId?: string; productionId?: string; contractorName?: string }): Promise<{ _count: { _all: number }; _sum: { wageAmount: string | null; workerCount: number | null } }> => {
    const res = await api.get<ApiResponse<{ _count: { _all: number }; _sum: { wageAmount: string | null; workerCount: number | null } }>>("/labour-entries/summary", { params });
    return res.data.data;
  },

  createDamageEntry: async (data: {
    plantId: string;
    brickSizeId: string;
    quantity: number;
    reason: "DRYING_DAMAGE" | "RAIN_DAMAGE" | "PRODUCTION_DEFECT" | "TRANSPORT_DAMAGE" | "OTHER";
    notes?: string;
    idempotencyKey: string;
  }): Promise<{ data: DamagedBrickDto; reused?: boolean }> => {
    const res = await api.post<ApiResponse<DamagedBrickDto>>("/damaged-bricks", data);
    return res.data;
  },

  getProductionDashboardSummary: async (params?: {
    plantId?: string;
    fromDate?: string;
    toDate?: string;
    preset?: "TODAY" | "WEEK" | "MONTH";
  }): Promise<ProductionDashboardSummaryDto> => {
    const res = await api.get<ApiResponse<ProductionDashboardSummaryDto>>("/production-dashboard/summary", { params });
    return res.data.data;
  },
};
