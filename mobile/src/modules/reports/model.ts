export type ReportType =
  | 'production'
  | 'inventory'
  | 'sales'
  | 'financial'
  | 'expenses'
  | 'customers'
  | 'vendors'
  | 'labour'
  | 'cashiers'
  | 'purchases'
  | 'collections'
  | 'vendor-payments';

export interface MaterialConsumptionReportItem {
  material: { id: string; name: string };
  unit: { id: string; code: string };
  quantityConsumed: number;
  calculatedQuantity?: number;
  isOverridden?: boolean;
  overrideReason?: string | null;
}

export interface LabourEntryReportItem {
  id: string;
  labourGroupName: string;
  workerCount: number;
  wageAmount: number;
}

export interface CostSnapshotReport {
  totalMaterialCost: number;
  costPerBrick: number;
}

export interface ProductionReportRow {
  id: string;
  productionDate: string;
  shift?: string | null;
  quantityProduced: number;
  recipeId?: string | null;
  recipeName?: string | null;
  recipeVersion?: number | null;
  plant?: { id: string; name: string } | null;
  brickSize?: { id: string; name: string } | null;
  materialConsumptions?: MaterialConsumptionReportItem[];
  labourEntries?: LabourEntryReportItem[];
  costSnapshot?: CostSnapshotReport | null;
}

export interface ProductionReportResponse {
  rows: ProductionReportRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ReportQueryParams {
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export function currentMonthRange(now = new Date()): { dateFrom: string; dateTo: string } {
  return {
    dateFrom: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
    dateTo: now.toISOString(),
  };
}


export function isFlowReport(type: ReportType): boolean {
  return type !== 'inventory' && type !== 'financial' && type !== 'customers' && type !== 'vendors';
}

export function dateRangePresets(): { id: string; label: string; dateFrom: string; dateTo: string }[] {
  const now = new Date();
  const currentMonth = currentMonthRange(now);

  const last30DaysStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const last90DaysStart = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  const allTimeStart = new Date('2020-01-01T00:00:00.000Z');

  return [
    { id: 'THIS_MONTH', label: 'This Month', dateFrom: currentMonth.dateFrom, dateTo: currentMonth.dateTo },
    { id: 'LAST_30_DAYS', label: 'Last 30 Days', dateFrom: last30DaysStart.toISOString(), dateTo: now.toISOString() },
    { id: 'LAST_90_DAYS', label: 'Last 90 Days', dateFrom: last90DaysStart.toISOString(), dateTo: now.toISOString() },
    { id: 'ALL_TIME', label: 'All Time', dateFrom: allTimeStart.toISOString(), dateTo: now.toISOString() },
  ];
}


