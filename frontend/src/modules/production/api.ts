import { apiClient as api } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export interface ProductionDto {
  id: string;
  plantId: string;
  brickSizeId: string;
  productionDate: string;
  shift: string | null;
  machineId?: string | null;
  machineName?: string | null;
  shiftId?: string | null;
  shiftName?: string | null;
  supervisorUserId?: string | null;
  supervisorName?: string | null;
  plannedQuantity?: string | null;
  quantityProduced: string;
  notes: string | null;
  idempotencyKey: string;
  recipeId?: string | null;
  recipeName?: string | null;
  recipeVersion?: number | null;
  status?: "POSTED" | "REVERSED";
  reversalReason?: string | null;
  reversedAt?: string | null;
  correctionOfProductionId?: string | null;
  correction?: { id: string; status: "POSTED" | "REVERSED" } | null;
  costSnapshot?: ProductionCostSnapshotDto | null;
  createdAt: string;
  updatedAt: string;
  plant?: { id: string; name: string };
  brickSize?: { id: string; name: string; sizeLabel: string };
  machine?: { id: string; name: string; code?: string | null; status: string } | null;
  structuredShift?: { id: string; name: string; startTime?: string | null; endTime?: string | null; status: string } | null;
  supervisor?: { id: string; fullName: string; status: string } | null;
  materialConsumptions?: ProductionMaterialConsumptionDto[];
}

export type ProductionHistoryFilters = {
  page?: number;
  pageSize?: number;
  plantId?: string;
  dateFrom?: string;
  dateTo?: string;
  brickSizeId?: string;
  recipeId?: string;
  machineId?: string;
  shiftId?: string;
  legacyShift?: string;
  supervisorUserId?: string;
  status?: "POSTED" | "REVERSED";
  hasMaterialOverride?: boolean;
};

export interface ProductionHistoryFilterOptionsDto {
  bricks: Array<{ id: string; name: string; sizeLabel: string; status: string }>;
  recipes: Array<{ id: string; name: string; isActive: boolean; version: number }>;
  machines: Array<{ id: string; name: string; code?: string | null; status: string }>;
  shifts: Array<{ id: string; name: string; startTime?: string | null; endTime?: string | null; status: string }>;
  supervisors: Array<{ id: string; fullName: string; status: string }>;
  legacyShifts: string[];
}

export interface ProductionMachineDto {
  id: string;
  plantId: string;
  name: string;
  code?: string | null;
  status: "ACTIVE" | "INACTIVE";
}

export interface ProductionSupervisorDto {
  id: string;
  fullName: string;
  role: { name: string };
}

export interface ProductionShiftDto {
  id: string;
  plantId: string;
  name: string;
  startTime?: string | null;
  endTime?: string | null;
  status: "ACTIVE" | "INACTIVE";
}

export interface ProductionMaterialConsumptionDto {
  id: string;
  productionId: string;
  materialId: string;
  unitId: string;
  quantityConsumed: string;
  calculatedQuantity?: string | null;
  isOverridden?: boolean;
  overrideReason?: string | null;
  overrideActorId?: string | null;
  overrideTimestamp?: string | null;
  overrideActor?: { id: string; fullName: string } | null;
  material?: { id: string; name: string };
  unit?: { id: string; name: string; code: string };
}

export interface ProductionCostSnapshotDto {
  id: string;
  totalMaterialCost: string;
  costPerBrick: string;
  materialBreakdown?: Array<{
    materialId: string;
    quantityConsumed: string;
    unitRate: string;
    lineCost: string;
    calculatedQuantity?: string | null;
    isOverridden?: boolean;
    overrideReason?: string | null;
    overrideActorId?: string | null;
    overrideTimestamp?: string | null;
  }>;
}

export interface ProductionRecipeDto {
  id: string;
  name: string;
  brickSizeId: string;
  isDefault: boolean;
  isActive: boolean;
  version: number;
  createdAt?: string;
  updatedAt?: string;
  brickSize?: { id: string; name: string; sizeLabel: string };
  materials: Array<{
    id: string;
    materialId: string;
    unitId: string;
    consumptionPerUnit: string;
    material?: { id: string; name: string; unit?: { id: string; code: string; name: string } };
    unit?: { id: string; code: string; name: string };
  }>;
}

export interface ProductionRecipeListDto {
  items: ProductionRecipeDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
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
  operationsSummary?: {
    reversedProductionCount: number;
    productionWithOverridesCount: number;
    costedProductionCount: number;
    totalMaterialCost: string;
    linkedLabourCost: string;
    knownDirectCost: string;
  };
  labourCostSummary: {
    totalWageAmount: string;
    totalWorkerCount: number;
    totalEntries: number;
    plantWise: Array<{ plantId: string; plantName: string; wageAmount: string; workerCount: number; entryCount: number }>;
  };
}

export const productionApi = {
  getHistoryFilterOptions: async (plantId?: string): Promise<ProductionHistoryFilterOptionsDto> => {
    const res = await api.get<ApiResponse<ProductionHistoryFilterOptionsDto>>("/production-reports/history-filter-options", {
      params: { plantId }
    });
    return res.data.data;
  },

  listSupervisors: async (plantId: string): Promise<ProductionSupervisorDto[]> => {
    const res = await api.get<ApiResponse<ProductionSupervisorDto[]>>("/production-masters/supervisors", {
      params: { plantId }
    });
    return res.data.data;
  },

  listMachines: async (plantId: string): Promise<ProductionMachineDto[]> => {
    const res = await api.get<ApiResponse<ProductionMachineDto[]>>("/production-masters/machines", {
      params: { plantId, status: "ACTIVE" }
    });
    return res.data.data;
  },

  listShifts: async (plantId: string): Promise<ProductionShiftDto[]> => {
    const res = await api.get<ApiResponse<ProductionShiftDto[]>>("/production-masters/shifts", {
      params: { plantId, status: "ACTIVE" }
    });
    return res.data.data;
  },

  createProduction: async (data: {
    plantId: string;
    brickSizeId: string;
    productionDate: string;
    shift?: string;
    machineId?: string;
    shiftId?: string;
    supervisorUserId?: string;
    plannedQuantity?: number;
    correctionOfProductionId?: string;
    quantityProduced: number;
    notes?: string;
    recipeId?: string;
    recipeName?: string;
    recipeVersion?: number;
    idempotencyKey: string;
    materialConsumptions: Array<{ materialId: string; unitId: string; quantityConsumed: number; calculatedQuantity?: number; isOverridden?: boolean; overrideReason?: string }>;
  }): Promise<{ data: ProductionDto; reused?: boolean }> => {
    const res = await api.post<ApiResponse<ProductionDto>>("/productions", data);
    return res.data;
  },

  reverseProduction: async (id: string, data: { reason: string; idempotencyKey: string }): Promise<{ production: ProductionDto; reused: boolean }> => {
    const res = await api.post<ApiResponse<{ production: ProductionDto; reused: boolean }>>(`/productions/${id}/reverse`, data);
    return res.data.data;
  },

  listProductions: async (params?: ProductionHistoryFilters): Promise<ProductionDto[]> => {
    const res = await api.get<ApiResponse<ProductionDto[]>>("/productions", { params });
    return res.data.data;
  },

  getProductionById: async (id: string): Promise<ProductionDto> => {
    const res = await api.get<ApiResponse<ProductionDto>>(`/productions/${id}`);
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

  listProductionRecipes: async (params?: {
    page?: number;
    pageSize?: number;
    search?: string;
    brickSizeId?: string;
    isDefault?: boolean;
    isActive?: boolean;
  }): Promise<ProductionRecipeDto[] | ProductionRecipeListDto> => {
    const res = await api.get<ApiResponse<ProductionRecipeDto[] | ProductionRecipeListDto>>("/production-recipes", { params });
    return res.data.data;
  },

  getProductionRecipeById: async (id: string): Promise<ProductionRecipeDto> => {
    const res = await api.get<ApiResponse<ProductionRecipeDto>>(`/production-recipes/${id}`);
    return res.data.data;
  },

  createProductionRecipe: async (data: {
    name: string;
    brickSizeId: string;
    isDefault: boolean;
    isActive: boolean;
    idempotencyKey?: string;
    materials: Array<{ materialId: string; unitId: string; consumptionPerUnit: number }>;
  }): Promise<ProductionRecipeDto> => {
    const res = await api.post<ApiResponse<ProductionRecipeDto>>("/production-recipes", data);
    return res.data.data;
  },

  updateProductionRecipe: async (
    id: string,
    data: {
      name?: string;
      isDefault?: boolean;
      isActive?: boolean;
      version?: number;
      idempotencyKey?: string;
      materials?: Array<{ materialId: string; unitId: string; consumptionPerUnit: number }>;
    }
  ): Promise<ProductionRecipeDto> => {
    const res = await api.patch<ApiResponse<ProductionRecipeDto>>(`/production-recipes/${id}`, data);
    return res.data.data;
  },

  calculateAutoConsumption: async (data: {
    brickSizeId: string;
    quantityProduced: number;
    recipeId?: string;
  }): Promise<{
    recipe: { id: string; name: string; brickSizeId: string; version: number; isDefault: boolean };
    quantityProduced: string;
    materialConsumptions: Array<{
      materialId: string;
      materialName: string;
      unitId: string;
      unitCode: string;
      consumptionPerUnit: string;
      calculatedQuantity: string;
    }>;
  }> => {
    const res = await api.post<ApiResponse<any>>("/auto-consumption/calculate", data);
    return res.data.data;
  },

  previewProductionCost: async (data: {
    quantityProduced: number;
    materialConsumptions: Array<{ materialId: string; quantityConsumed: number; calculatedQuantity?: number; isOverridden?: boolean; overrideReason?: string }>;
  }): Promise<{
    totalMaterialCost: string;
    costPerBrick: string;
    materialBreakdown: Array<{
      materialId: string;
      quantityConsumed: string;
      unitRate: string;
      lineCost: string;
      calculatedQuantity?: string | null;
      isOverridden?: boolean;
      overrideReason?: string | null;
    }>;
  }> => {
    const res = await api.post<ApiResponse<any>>("/productions/cost-preview", data);
    return res.data.data;
  }
};
