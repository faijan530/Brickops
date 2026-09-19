import { apiRequest } from '@/core/api/client';
export type Production={id:string;plantId:string;brickSizeId:string;productionDate:string;shift?:string|null;machineId?:string|null;machineName?:string|null;shiftId?:string|null;shiftName?:string|null;supervisorUserId?:string|null;supervisorName?:string|null;plannedQuantity?:string|null;quantityProduced:string;notes?:string|null;idempotencyKey:string;recipeId?:string|null;recipeName?:string|null;recipeVersion?:number|null;status?:'POSTED'|'REVERSED';reversalReason?:string|null;reversedAt?:string|null;correctionOfProductionId?:string|null;correction?:{id:string;status:'POSTED'|'REVERSED'}|null;brickSize?:{id:string;name:string;sizeLabel:string};plant?:{id:string;name:string};materialConsumptions?:Array<{id?:string;materialId:string;unitId:string;quantityConsumed:string|number;calculatedQuantity?:string|number|null;isOverridden?:boolean;overrideReason?:string|null}>;};
export type MaterialConsumption={materialId:string;unitId:string;quantityConsumed:number;calculatedQuantity?:number|undefined;isOverridden?:boolean|undefined;overrideReason?:string|undefined};
export type ProductionPayload={plantId:string;brickSizeId:string;productionDate:string;shift?:string|undefined;machineId?:string|undefined;shiftId?:string|undefined;supervisorUserId?:string|undefined;plannedQuantity?:number|undefined;correctionOfProductionId?:string|undefined;quantityProduced:number;notes?:string|undefined;recipeId?:string|undefined;recipeName?:string|undefined;recipeVersion?:number|undefined;idempotencyKey:string;materialConsumptions:MaterialConsumption[]};
export type ProductionHistoryFilters={
  plantId?:string;
  dateFrom?:string;
  dateTo?:string;
  brickSizeId?:string;
  recipeId?:string;
  machineId?:string;
  shiftId?:string;
  legacyShift?:string;
  supervisorUserId?:string;
  status?:'POSTED'|'REVERSED';
  hasMaterialOverride?:boolean;
  page?:number;
  pageSize?:number;
};
export type ProductionHistoryFilterOptions={
  bricks:{id:string;name:string;sizeLabel:string;status:string}[];
  recipes:{id:string;name:string;isActive:boolean;version:number}[];
  machines:{id:string;name:string;code?:string|null;status:string}[];
  shifts:{id:string;name:string;startTime?:string|null;endTime?:string|null;status:string}[];
  supervisors:{id:string;fullName:string;status:string}[];
  legacyShifts:string[];
};
export type ProductionSupervisor={id:string;fullName:string;role:{name:string}};
export type ProductionMachine={id:string;plantId:string;name:string;code?:string|null;status:'ACTIVE'|'INACTIVE'};
export type ProductionShift={id:string;plantId:string;name:string;startTime?:string|null;endTime?:string|null;status:'ACTIVE'|'INACTIVE'};
export type Recipe={id:string;name:string;brickSizeId:string;isDefault:boolean;isActive:boolean;version:number;brickSize?:{name:string;sizeLabel:string};materials:{id:string;materialId:string;unitId:string;consumptionPerUnit:string;material?:{name:string};unit?:{code:string}}[]};
function q(p:Record<string,string|number|boolean|undefined>){const s=new URLSearchParams();Object.entries(p).forEach(([k,v])=>{if(v!==undefined)s.set(k,String(v))});return s.toString()?`?${s}`:''}
export type CostPreviewBreakdownItem = {
  materialId: string;
  quantityConsumed: string | number;
  unitRate: string | number;
  lineCost: string | number;
  isOverridden?: boolean;
};

export type CostPreviewResponse = {
  totalMaterialCost: string | number;
  costPerBrick: string | number;
  materialBreakdown: CostPreviewBreakdownItem[];
};

export const productionApi = {
  supervisors: (plantId: string) =>
    apiRequest<ProductionSupervisor[]>(`/production-masters/supervisors${q({ plantId })}`),
  machines: (plantId: string) =>
    apiRequest<ProductionMachine[]>(`/production-masters/machines${q({ plantId, status: 'ACTIVE' })}`),
  shifts: (plantId: string) =>
    apiRequest<ProductionShift[]>(`/production-masters/shifts${q({ plantId, status: 'ACTIVE' })}`),
  historyFilterOptions: (plantId?: string) =>
    apiRequest<ProductionHistoryFilterOptions>(`/production-reports/history-filter-options${q({ plantId })}`),
  list: (filters: ProductionHistoryFilters = {}) =>
    apiRequest<Production[]>(`/productions${q({ page: 1, pageSize: 100, ...filters })}`),
  get: (id: string) => apiRequest<Production>(`/productions/${id}`),
  reverse: (id: string, p: { reason: string; idempotencyKey: string }) =>
    apiRequest<{ production: Production; reused: boolean }>(`/productions/${id}/reverse`, {
      method: 'POST',
      body: JSON.stringify(p),
    }),
  create: (p: ProductionPayload) =>
    apiRequest<{ production: Production; reused?: boolean } | Production>('/productions', {
      method: 'POST',
      body: JSON.stringify(p),
    }),
  previewCost: (p: {
    plantId: string;
    quantityProduced: number;
    materialConsumptions: {
      materialId: string;
      quantityConsumed: number;
      calculatedQuantity?: number | undefined;
      isOverridden?: boolean | undefined;
      overrideReason?: string | undefined;
    }[];
  }) =>
    apiRequest<CostPreviewResponse>('/productions/cost-preview', {
      method: 'POST',
      body: JSON.stringify(p),
    }),
  finished: (plantId?: string) => apiRequest<any[]>(`/finished-stock${q({ plantId, page: 1, pageSize: 100 })}`),
  ledger: async (plantId?: string) => {
    const res = await apiRequest<{ items: any[]; total: number } | any[]>(
      `/production-ledger${q({ plantId, page: 1, pageSize: 100 })}`
    );
    return Array.isArray(res) ? res : (res?.items ?? []);
  },
  recipes: () => apiRequest<Recipe[] | { items: Recipe[] }>('/production-recipes?page=1&pageSize=100'),
  createRecipe: (p: any) =>
    apiRequest<Recipe>('/production-recipes', { method: 'POST', body: JSON.stringify(p) }),
  updateRecipe: (id: string, p: any) =>
    apiRequest<Recipe>(`/production-recipes/${id}`, { method: 'PATCH', body: JSON.stringify(p) }),
  calculate: (p: { brickSizeId: string; quantityProduced: number; recipeId?: string }) =>
    apiRequest<{
      recipe: { id: string; name: string; version: number };
      materialConsumptions: { materialId: string; unitId: string; calculatedQuantity: string }[];
    }>('/auto-consumption/calculate', { method: 'POST', body: JSON.stringify(p) }),
  damage: (p: {
    plantId: string;
    brickSizeId: string;
    quantity: number;
    reason: string;
    notes?: string;
    idempotencyKey: string;
  }) => apiRequest<any>('/damaged-bricks', { method: 'POST', body: JSON.stringify(p) }),
  labour: async (plantId?: string) => {
    const res = await apiRequest<{ items: any[]; total: number } | any[]>(
      `/labour/work${q({ plantId, page: 1, pageSize: 100 })}`
    );
    return Array.isArray(res) ? res : (res?.items ?? []);
  },
};
export { normalizeRecipes } from './model';
