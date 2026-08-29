import { apiRequest } from '@/core/api/client';

export type DashboardPeriod = 'TODAY' | 'MTD' | 'YTD' | 'CUSTOM';
export type DashboardParams = { plantId?: string; period?: DashboardPeriod; dateFrom?: string; dateTo?: string };
export type Metric = { amount: number; previousAmount: number; changePct: number | null };
export type DashboardOverview = {
  metadata: { generatedAt: string; scope: { type: 'PLANT' | 'ALL_ALLOWED'; plantId: string | null; plantIds: string[] } };
  visibility: { operational: boolean; financial: boolean; labour: boolean; cashier: boolean };
  operational: null | {
    production: { quantity: number; count: number; previousQuantity: number; changePct: number | null; href: string };
    rawMaterialStock: { itemCount: number; lowStockCount: number; href: string };
    finishedStock: { itemCount: number; availableQuantity: number; damagedQuantity: number; href: string };
    labour: null | { workCost: number; workEntries: number; outstanding: number; previousWorkCost: number; changePct: number | null; href: string };
    alerts: { openCount: number; criticalCount: number; href: string };
  };
  financial: null | {
    sales: Metric & { count: number; dueAmount: number; href: string };
    purchases: Metric & { count: number; dueAmount: number; href: string };
    expenses: Metric & { count: number; href: string };
    customerCollections: Metric & { count: number; href: string };
    vendorPayments: Metric & { count: number; href: string };
    customerDue: { amount: number; availableAdvance: number | null; href: string };
    vendorPayable: { amount: number; availableAdvance: number | null; href: string };
    cashier: null | { activeCount: number; accountableBalance: number; href: string };
  };
};
export type DashboardActionItems = {
  lowStock: { id: string; currentQuantity: number; lowStockThreshold: number; material: { id: string; name: string }; unit: { id?: string; code: string }; plant: { id: string; name: string }; updatedAt?: string }[];
  alerts: { id: string; alertType?: string; message: string; severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'; createdAt?: string; plant?: { id?: string; name: string } | null }[];
  labourOutstanding: { currentOutstanding: number; labour: { id: string; name: string; mobile?: string | null }; plant: { id: string; name: string }; dueDate?: string | null; updatedAt?: string }[];
  customerDue: { customer: { id: string; name: string; mobile?: string | null }; amount: number; availableAdvance?: number | null; dueDate?: string | null; basis?: string }[];
  vendorPayable: { vendor: { id: string; name: string; mobile?: string | null }; amount: number; availableAdvance?: number | null; dueDate?: string | null; basis?: string }[];
  recentSales?: { id: string; invoiceNumber?: string | null; salesDate: string; totalAmount: number; dueAmount: number; customer: { id: string; name: string }; plant: { id: string; name: string } }[];
  recentPurchases?: { id: string; purchaseDate: string; totalAmount: number; dueAmount: number; vendor: { id: string; name: string }; material: { id: string; name: string }; plant: { id: string; name: string } }[];
  recentCollections?: { id: string; paymentDate: string; amount: number; paymentMethod: string; purpose: string; customer: { id: string; name: string }; plant?: { id: string; name: string } | null }[];
  recentVendorPayments?: { id: string; paymentDate: string; amount: number; paymentMethod: string; purpose: string; vendor: { id: string; name: string }; plant?: { id: string; name: string } | null }[];
};

function query(params: DashboardParams): string {
  const search = new URLSearchParams();
  if (params.plantId) search.set('plantId', params.plantId);
  if (params.period) search.set('period', params.period);
  if (params.dateFrom) search.set('dateFrom', params.dateFrom);
  if (params.dateTo) search.set('dateTo', params.dateTo);
  const value = search.toString(); return value ? `?${value}` : '';
}
export const dashboardApi = {
  overview: (params: DashboardParams) => apiRequest<DashboardOverview>(`/dashboard/overview${query(params)}`),
  actionItems: (params: DashboardParams) => apiRequest<DashboardActionItems>(`/dashboard/action-items${query(params)}`),
  trends: (params: DashboardParams) => apiRequest<unknown>(`/dashboard/trends${query(params)}`),
  plantComparison: (params: DashboardParams) => apiRequest<unknown>(`/dashboard/plant-comparison${query(params)}`)
};
