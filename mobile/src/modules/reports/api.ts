import { apiRequest, ApiRequestError } from '@/core/api/client';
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

function q(p: Record<string, string | number | boolean | undefined | null>) {
  const s = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') s.set(k, String(v));
  });
  return s.toString() ? `?${s}` : '';
}

export const reportsApi = {
  get: async (type: ReportType, plantId?: string | null, params?: ReportQueryParams) => {
    const search = new URLSearchParams();
    if (plantId) search.set('plantId', plantId);
    search.set('page', String(params?.page ?? 1));
    search.set('pageSize', String(params?.pageSize ?? 50));
    if (!entityReports.has(type) && type !== 'inventory') {
      const range = currentMonthRange();
      search.set('dateFrom', params?.dateFrom ?? range.dateFrom);
      search.set('dateTo', params?.dateTo ?? range.dateTo);
    }

    try {
      return await apiRequest<unknown>(`/reports/${type}?${search.toString()}`);
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        (error.detail.status === 403 ||
          error.detail.code === 'PLAN_FEATURE_NOT_AVAILABLE' ||
          error.detail.message?.includes('not included in the current plan') ||
          error.detail.message?.includes('advancedReports'))
      ) {
        // Seamless fallback to operational endpoints when advancedReports endpoint is plan-restricted
        return await fallbackOperationalData(type, plantId, params);
      }
      throw error;
    }
  },
};

async function fallbackOperationalData(
  type: ReportType,
  plantId?: string | null,
  params?: ReportQueryParams
): Promise<any> {
  const pid = plantId || undefined;
  const page = params?.page ?? 1;
  const pageSize = params?.pageSize ?? 100;

  switch (type) {
    case 'production': {
      const res = await apiRequest<any>(`/productions${q({ plantId: pid, page, pageSize })}`);
      const items = Array.isArray(res) ? res : (res?.items ?? res?.rows ?? []);
      return { rows: items, items, total: items.length };
    }
    case 'inventory': {
      const [raw, finished] = await Promise.all([
        apiRequest<any[]>(`/material-stock${q({ plantId: pid })}`).catch(() => []),
        apiRequest<any[]>(`/finished-stock${q({ plantId: pid, page: 1, pageSize: 100 })}`).catch(() => []),
      ]);
      const rawMaterials = Array.isArray(raw) ? raw : (raw as any)?.items ?? [];
      const finishedGoods = Array.isArray(finished) ? finished : (finished as any)?.items ?? [];
      return { rawMaterials, finishedGoods };
    }
    case 'sales': {
      const res = await apiRequest<any>(`/sales${q({ plantId: pid, page, pageSize })}`);
      const items = Array.isArray(res) ? res : (res?.items ?? res?.rows ?? []);
      return { rows: items, items, total: items.length };
    }
    case 'expenses': {
      const res = await apiRequest<any>(`/expenses${q({ plantId: pid, page, pageSize })}`);
      const items = Array.isArray(res) ? res : (res?.items ?? res?.rows ?? []);
      return { rows: items, items, total: items.length };
    }
    case 'customers': {
      const res = await apiRequest<any>(`/customers${q({ page, pageSize })}`);
      const items = Array.isArray(res) ? res : (res?.items ?? res?.rows ?? []);
      return { rows: items, items, total: items.length };
    }
    case 'vendors': {
      const res = await apiRequest<any>(`/vendors${q({ page, pageSize })}`);
      const items = Array.isArray(res) ? res : (res?.items ?? res?.rows ?? []);
      return { rows: items, items, total: items.length };
    }
    case 'labour': {
      const res = await apiRequest<any>(`/labour${q({ plantId: pid, page, pageSize })}`).catch(() =>
        apiRequest<any>(`/labour/work${q({ plantId: pid, page, pageSize })}`)
      );
      const items = Array.isArray(res) ? res : (res?.items ?? res?.rows ?? []);
      return { rows: items, items, total: items.length };
    }
    case 'cashiers': {
      const res = await apiRequest<any>(`/cashiers${q({ plantId: pid })}`);
      const items = Array.isArray(res) ? res : (res?.items ?? res?.rows ?? []);
      return { rows: items, items, total: items.length };
    }
    case 'purchases': {
      const res = await apiRequest<any>(`/material-purchases${q({ plantId: pid, page, pageSize })}`);
      const items = Array.isArray(res) ? res : (res?.items ?? res?.rows ?? []);
      return { rows: items, items, total: items.length };
    }
    case 'collections': {
      const res = await apiRequest<any>(`/customer-payments${q({ plantId: pid, page, pageSize })}`);
      const items = Array.isArray(res) ? res : (res?.items ?? res?.rows ?? []);
      return { rows: items, items, total: items.length };
    }
    case 'vendor-payments': {
      const res = await apiRequest<any>(`/vendor-payments${q({ plantId: pid, page, pageSize })}`);
      const items = Array.isArray(res) ? res : (res?.items ?? res?.rows ?? []);
      return { rows: items, items, total: items.length };
    }
    case 'financial': {
      const res = await apiRequest<any>(`/dashboard${q({ plantId: pid })}`).catch(() => ({}));
      return res;
    }
    default:
      return { rows: [], items: [] };
  }
}
