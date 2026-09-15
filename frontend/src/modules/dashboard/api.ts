import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export type DashboardSummaryDto = {
  todayProduction: { quantity: number; count: number };
  todaySales: { amount: number; count: number; dueAmount: number };
  customerOutstanding: number;
  vendorPayable: number;
  expenseSummary: { todayAmount: number; todayCount: number };
  lowStockAlerts: number;
  openAlerts: number;
  generatedAt: string;
};

export type DashboardAlertDto = {
  id: string;
  alertType: string;
  message: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  isResolved: boolean;
  createdAt: string;
  plant?: { id: string; name: string } | null;
};

export type DashboardPeriod = "TODAY" | "MTD" | "YTD" | "CUSTOM";
export type DashboardAnalyticsParams = {
  plantId?: string;
  period?: DashboardPeriod;
  dateFrom?: string;
  dateTo?: string;
};

export type DashboardAnalyticsMetadata = {
  period: DashboardPeriod;
  dateFrom: string;
  dateTo: string;
  comparisonDateFrom: string;
  comparisonDateTo: string;
  timezone: string;
  generatedAt: string;
  scope: { type: "PLANT" | "ALL_ALLOWED"; plantId: string | null; plantIds: string[] };
  customerDueBasis: "CUSTOMER_ACCOUNT_SUMMARY" | "SCOPED_SALE_DUE";
  vendorPayableBasis: "VENDOR_ACCOUNT_SUMMARY" | "SCOPED_PURCHASE_DUE";
};

export type MetricWithComparison = {
  amount: number;
  previousAmount: number;
  changePct: number | null;
};

export type DashboardOverviewDto = {
  metadata: DashboardAnalyticsMetadata;
  visibility: { operational: boolean; financial: boolean; labour: boolean; cashier: boolean };
  operational: null | {
    production: { quantity: number; count: number; previousQuantity: number; changePct: number | null; href: string };
    rawMaterialStock: { itemCount: number; lowStockCount: number; href: string };
    finishedStock: { itemCount: number; availableQuantity: number; damagedQuantity: number; href: string };
    labour: null | { workCost: number; workEntries: number; outstanding: number; previousWorkCost: number; changePct: number | null; href: string };
    alerts: { openCount: number; criticalCount: number; href: string };
  };
  financial: null | {
    sales: MetricWithComparison & { count: number; dueAmount: number; href: string };
    purchases: MetricWithComparison & { count: number; dueAmount: number; href: string };
    expenses: MetricWithComparison & { count: number; href: string };
    customerCollections: MetricWithComparison & { count: number; attribution: "TENANT_PAYMENTS" | "ALLOCATED_TO_SCOPED_SALES"; href: string };
    vendorPayments: MetricWithComparison & { count: number; href: string };
    customerDue: { amount: number; availableAdvance: number | null; basis: string; href: string };
    vendorPayable: { amount: number; availableAdvance: number | null; basis: string; href: string };
    cashier: null | { activeCount: number; accountableBalance: number; href: string };
  };
};

export type DashboardTrendsDto = {
  metadata: DashboardAnalyticsMetadata;
  visibility: DashboardOverviewDto["visibility"];
  rows: Array<{
    date: string;
    productionQuantity: number | null;
    salesAmount: number | null;
    purchaseAmount: number | null;
    expenseAmount: number | null;
  }>;
};

export type DashboardActionItemsDto = {
  metadata: DashboardAnalyticsMetadata;
  visibility: DashboardOverviewDto["visibility"];
  lowStock: Array<{
    id: string;
    currentQuantity: number;
    lowStockThreshold: number;
    material: { id: string; name: string };
    unit: { id: string; code: string };
    plant: { id: string; name: string };
  }>;
  alerts: Array<{
    id: string;
    alertType: string;
    message: string;
    severity: "HIGH" | "CRITICAL";
    createdAt: string;
    plant?: { id: string; name: string } | null;
  }>;
  labourOutstanding: Array<{
    currentOutstanding: number;
    labour: { id: string; name: string; mobile?: string | null };
    plant: { id: string; name: string };
  }>;
  customerDue: Array<{
    customer: { id: string; name: string; mobile?: string | null };
    amount: number;
    availableAdvance: number | null;
    basis: "CUSTOMER_ACCOUNT_SUMMARY" | "SCOPED_SALE_DUE";
  }>;
  vendorPayable: Array<{
    vendor: { id: string; name: string; mobile?: string | null };
    amount: number;
    availableAdvance: number | null;
    basis: "VENDOR_ACCOUNT_SUMMARY" | "SCOPED_PURCHASE_DUE";
  }>;
  recentSales: Array<{
    id: string;
    invoiceNumber?: string | null;
    salesDate: string;
    totalAmount: number;
    dueAmount: number;
    customer: { id: string; name: string };
    plant: { id: string; name: string };
  }>;
  recentPurchases: Array<{
    id: string;
    purchaseDate: string;
    totalAmount: number;
    dueAmount: number;
    vendor: { id: string; name: string };
    material: { id: string; name: string };
    plant: { id: string; name: string };
  }>;
  recentCollections: Array<{
    id: string;
    paymentDate: string;
    amount: number;
    paymentMethod: string;
    purpose: string;
    customer: { id: string; name: string };
    plant?: { id: string; name: string } | null;
    basis: "TENANT_PAYMENT" | "SCOPED_SALE_ALLOCATION";
  }>;
  recentVendorPayments: Array<{
    id: string;
    paymentDate: string;
    amount: number;
    paymentMethod: string;
    purpose: string;
    vendor: { id: string; name: string };
    plant?: { id: string; name: string } | null;
  }>;
  links: Record<"customers" | "vendors" | "labour" | "inventory" | "sales" | "purchases" | "alerts", string>;
};

export type DashboardPlantComparisonDto = {
  metadata: DashboardAnalyticsMetadata;
  visibility: DashboardOverviewDto["visibility"];
  rows: Array<{
    plant: { id: string; name: string };
    operational: null | { productionQuantity: number; productionCount: number; finishedAvailable: number; finishedDamaged: number };
    financial: null | { salesAmount: number; salesDue: number; purchaseAmount: number; vendorDue: number; expenseAmount: number };
  }>;
};

export type ProfitabilityConfidence = "HIGH" | "PARTIAL" | "LOW";

export type ProfitabilityMetricsDto = {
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

export type DashboardProfitabilityDto = {
  metadata: {
    period: DashboardPeriod;
    dateFrom: string;
    dateTo: string;
    timezone: string;
    generatedAt: string;
    scope: { type: "PLANT" | "ALL_ALLOWED"; plantId: string | null; plantIds: string[] };
    methodology: "ESTIMATED_OPERATING_PROFITABILITY_V1";
    accountingNote: string;
  };
  summary: ProfitabilityMetricsDto;
  plants: Array<ProfitabilityMetricsDto & {
    plant: {
      id: string;
      name: string;
      responsibleUser: { id: string; name: string; roleName: string } | null;
    };
    entryCounts: {
      production: number;
      sales: number;
      purchases: number;
      expenses: number;
      labour: number;
      collections: number;
    };
    materialResaleItemCount: number;
  }>;
};

export const dashboardApi = {
  getSummary: async (params?: { plantId?: string }) =>
    (await apiClient.get<ApiResponse<DashboardSummaryDto>>("/dashboard/summary", { params })).data.data,
  getAlerts: async (params?: { plantId?: string; unresolvedOnly?: boolean }) =>
    (await apiClient.get<ApiResponse<{ rows: DashboardAlertDto[]; total: number; generatedAt: string }>>("/dashboard/alerts", { params })).data.data,
  getOverview: async (params?: DashboardAnalyticsParams) =>
    (await apiClient.get<ApiResponse<DashboardOverviewDto>>("/dashboard/overview", { params })).data.data,
  getTrends: async (params?: DashboardAnalyticsParams) =>
    (await apiClient.get<ApiResponse<DashboardTrendsDto>>("/dashboard/trends", { params })).data.data,
  getActionItems: async (params?: DashboardAnalyticsParams) =>
    (await apiClient.get<ApiResponse<DashboardActionItemsDto>>("/dashboard/action-items", { params })).data.data,
  getPlantComparison: async (params?: DashboardAnalyticsParams) =>
    (await apiClient.get<ApiResponse<DashboardPlantComparisonDto>>("/dashboard/plant-comparison", { params })).data.data,
  getProfitability: async (params?: DashboardAnalyticsParams) =>
    (await apiClient.get<ApiResponse<DashboardProfitabilityDto>>("/dashboard/profitability", { params })).data.data
};
