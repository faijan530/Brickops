import { apiRequest } from '@/core/api/client';
import { currentMonthRange, type ReportQueryParams, type ReportType } from './model';

export type {
  CostSnapshotReport,
  LabourEntryReportItem,
  MaterialConsumptionReportItem,
  ProductionReportResponse,
  ProductionReportRow,
  ReportQueryParams,
  ReportType,
} from './model';
export { currentMonthRange, dateRangePresets, isFlowReport } from './model';

const entityReports = new Set<ReportType>(['financial', 'customers', 'vendors']);

export const reportsApi = {
  get: (type: ReportType, plantId?: string | null, params?: ReportQueryParams) => {
    const search = new URLSearchParams();
    if (plantId) search.set('plantId', plantId);
    search.set('page', String(params?.page ?? 1));
    search.set('pageSize', String(params?.pageSize ?? 50));
    if (!entityReports.has(type) && type !== 'inventory') {
      const range = currentMonthRange();
      search.set('dateFrom', params?.dateFrom ?? range.dateFrom);
      search.set('dateTo', params?.dateTo ?? range.dateTo);
    }
    return apiRequest<unknown>(`/reports/${type}?${search.toString()}`);
  },
};

