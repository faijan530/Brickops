export type ReportType = 'production' | 'inventory' | 'sales' | 'financial' | 'expenses' | 'customers' | 'vendors' | 'labour' | 'cashiers' | 'purchases' | 'collections' | 'vendor-payments';

export function currentMonthRange(now = new Date()): { dateFrom: string; dateTo: string } {
  return { dateFrom: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(), dateTo: now.toISOString() };
}
