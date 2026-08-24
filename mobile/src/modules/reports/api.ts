import { apiRequest } from '@/core/api/client';
import { currentMonthRange, type ReportType } from './model';

export type { ReportType } from './model';
export { currentMonthRange } from './model';

const entityReports = new Set<ReportType>(['financial','customers','vendors']);
export const reportsApi = {
  get: (type: ReportType, plantId?: string | null) => {
    const search = new URLSearchParams(); if (plantId) search.set('plantId', plantId); search.set('page','1'); search.set('pageSize','50');
    if (!entityReports.has(type) && type !== 'inventory') { const range = currentMonthRange(); search.set('dateFrom',range.dateFrom); search.set('dateTo',range.dateTo); }
    return apiRequest<unknown>(`/reports/${type}?${search.toString()}`);
  }
};
