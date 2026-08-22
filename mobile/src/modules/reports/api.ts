import { apiRequest } from '@/core/api/client';
export type ReportType = 'production' | 'inventory' | 'sales' | 'financial' | 'expenses' | 'customers' | 'vendors' | 'labour' | 'cashiers' | 'purchases' | 'collections' | 'vendor-payments';
const entityReports = new Set<ReportType>(['financial','customers','vendors']);
export function currentMonthRange(now = new Date()): { dateFrom: string; dateTo: string } {
  return { dateFrom: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(), dateTo: now.toISOString() };
}
export const reportsApi = {
  get: (type: ReportType, plantId?: string | null) => {
    const search = new URLSearchParams(); if (plantId) search.set('plantId', plantId); search.set('page','1'); search.set('pageSize','50');
    if (!entityReports.has(type) && type !== 'inventory') { const range = currentMonthRange(); search.set('dateFrom',range.dateFrom); search.set('dateTo',range.dateTo); }
    return apiRequest<unknown>(`/reports/${type}?${search.toString()}`);
  }
};
