import { apiRequest } from '@/core/api/client';
import type { DashboardParams } from '@/modules/dashboard/api';

export type ResponsibleUser = {
  id: string;
  fullName: string;
  status: 'ACTIVE' | 'INACTIVE';
  role: { id: string; name: string };
};

export type MonitoringPlant = {
  id: string;
  name: string;
  address: string;
  state: string;
  district: string;
  status: 'ACTIVE' | 'INACTIVE';
  responsibleUserId?: string | null;
  responsibleUser?: ResponsibleUser | null;
};

export type MonitoringStaff = {
  id: string;
  fullName: string;
  status: 'ACTIVE' | 'INACTIVE';
  role: { id: string; name: string };
};

export type PlantComparisonRow = {
  plant: { id: string; name: string };
  operational: null | {
    productionQuantity: number;
    productionCount: number;
    finishedAvailable: number;
    finishedDamaged: number;
  };
  financial: null | {
    salesAmount: number;
    salesDue: number;
    purchaseAmount: number;
    vendorDue: number;
    expenseAmount: number;
  };
};

export type PlantComparisonResponse = {
  rows: PlantComparisonRow[];
};

export type ProfitabilityConfidence = 'HIGH' | 'PARTIAL' | 'LOW';

export type ProfitabilityMetrics = {
  plant: {
    id: string;
    name: string;
    responsibleUser: { id: string; name: string; roleName: string } | null;
  };
  netSalesRevenue: number;
  billedAmount: number;
  gstCollected: number;
  collections: number;
  salesDue: number;
  purchaseSpend: number;
  productionQuantity: number;
  productionMaterialCostIncurred: number;
  estimatedBrickMaterialCogs: number;
  materialResaleCogs: number;
  labourCost: number;
  operatingExpenses: number;
  estimatedOperatingProfit: number;
  operatingMarginPct: number | null;
  brickSoldQuantity: number;
  brickCostedQuantity: number;
  brickCostCoveragePct: number;
  materialResaleUntrustedCount: number;
  confidence: ProfitabilityConfidence;
  warnings: string[];
};

export type ProfitabilityResponse = {
  metadata: {
    period: string;
    dateFrom: string;
    dateTo: string;
    timezone: string;
    accountingNote: string;
  };
  summary: Omit<ProfitabilityMetrics, 'plant'>;
  plants: ProfitabilityMetrics[];
};

export type ActivityRow = {
  id: string;
  occurredAt: string;
  action: string;
  category: string;
  title: string;
  detail?: string | null;
  plant: { id: string; name: string } | null;
  actor: { id: string; name: string } | null;
};

export type ActivityResponse = {
  rows: ActivityRow[];
  total: number;
  page: number;
  pageSize: number;
  generatedAt: string;
};

function query(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const value = search.toString();
  return value ? `?${value}` : '';
}

function dashboardQuery(params: DashboardParams) {
  return query({
    plantId: params.plantId,
    period: params.period,
    dateFrom: params.dateFrom,
    dateTo: params.dateTo,
  });
}

export const monitoringApi = {
  plants: () => apiRequest<MonitoringPlant[]>('/plants'),
  activeStaff: () =>
    apiRequest<{ rows: MonitoringStaff[]; total: number; page: number; pageSize: number }>(
      '/staff?page=1&pageSize=100&status=ACTIVE'
    ),
  updateResponsible: (plantId: string, responsibleUserId: string | null) =>
    apiRequest<MonitoringPlant>(`/plants/${plantId}`, {
      method: 'PATCH',
      body: JSON.stringify({ responsibleUserId }),
    }),
  plantComparison: (params: DashboardParams) =>
    apiRequest<PlantComparisonResponse>(`/dashboard/plant-comparison${dashboardQuery(params)}`),
  profitability: (params: DashboardParams) =>
    apiRequest<ProfitabilityResponse>(`/dashboard/profitability${dashboardQuery(params)}`),
  activity: (params: { plantId?: string; page?: number; pageSize?: number } = {}) =>
    apiRequest<ActivityResponse>(
      `/activity${query({ plantId: params.plantId, page: params.page ?? 1, pageSize: params.pageSize ?? 50 })}`
    ),
};
