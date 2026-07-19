import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export type ExpensePaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
export type ExpenseStatus = "ACTIVE" | "CANCELLED";
export type ExpenseLedgerType = "EXPENSE_CREATED" | "EXPENSE_UPDATED" | "EXPENSE_CANCELLED";

export interface ExpenseDto {
  id: string;
  plantId: string;
  categoryId: string;
  amount: string;
  expenseDate: string;
  paymentMethod?: ExpensePaymentMethod | null;
  paymentTimestamp?: string | null;
  paymentNotes?: string | null;
  notes?: string | null;
  status: ExpenseStatus;
  idempotencyKey?: string | null;
  createdBy: string;
  paidByUserId?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  updatedAt: string;
  plant?: { id: string; name: string };
  category?: { id: string; name: string };
  createdByUser?: { id: string; fullName: string };
  paidByUser?: { id: string; fullName: string } | null;
  ledgers?: ExpenseLedgerDto[];
}

export interface ExpenseLedgerDto {
  id: string;
  expenseId: string;
  plantId: string;
  categoryId: string;
  ledgerType: ExpenseLedgerType;
  amount: string;
  expenseDate: string;
  paymentMethod?: ExpensePaymentMethod | null;
  paymentTimestamp?: string | null;
  paymentNotes?: string | null;
  notes?: string | null;
  expenseStatus: ExpenseStatus;
  mutationIdempotencyKey?: string | null;
  createdAt: string;
  plant?: { id: string; name: string };
  category?: { id: string; name: string };
  createdByUser?: { id: string; fullName: string };
}

export interface ExpenseListResponse {
  rows: ExpenseDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ExpenseLedgerListResponse {
  rows: ExpenseLedgerDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ExpenseDashboardDto {
  todayExpense: number;
  todayExpenseCount: number;
  monthlyExpense: number;
  monthlyExpenseCount: number;
  topCategory: { categoryId: string; categoryName: string; amount: number } | null;
  categoryBreakdown: Array<{ categoryId: string; categoryName: string; amount: number; expenseCount: number }>;
  plantBreakdown: Array<{ plantId: string; plantName: string; amount: number; expenseCount: number }>;
  recentExpenses: ExpenseDto[];
}

export interface ExpenseSyncSnapshot {
  categories: Array<{ id: string; name: string; description?: string | null }>;
  recentExpenses: ExpenseDto[];
  dashboard: ExpenseDashboardDto;
  generatedAt: string;
}

export type DailyExpenseReportRow = {
  date: string;
  totalAmount: number;
  expenseCount: number;
  categories: Record<string, number>;
};

export type MonthlyExpenseReportRow = {
  month: string;
  totalAmount: number;
  expenseCount: number;
  categories: Record<string, number>;
};

export type PlantWiseExpenseReportRow = {
  plantId: string;
  plantName: string;
  totalAmount: number;
  expenseCount: number;
  categories: Record<string, number>;
};

export interface ExpenseListParams {
  search?: string;
  plantId?: string;
  categoryId?: string;
  paymentMethod?: ExpensePaymentMethod;
  status?: ExpenseStatus;
  expenseDateFrom?: string;
  expenseDateTo?: string;
  page?: number;
  pageSize?: number;
}

export interface ExpenseLedgerListParams {
  expenseId?: string;
  plantId?: string;
  categoryId?: string;
  ledgerType?: ExpenseLedgerType;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface ExpenseReportParams {
  plantId?: string;
  categoryId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export const expenseApi = {
  createExpense: async (payload: {
    plantId: string;
    categoryId: string;
    amount: number;
    expenseDate: string;
    paymentMethod?: ExpensePaymentMethod;
    paidByUserId?: string;
    paymentTimestamp?: string;
    paymentNotes?: string;
    notes?: string;
    idempotencyKey: string;
    cashierId?: string;
  }) => (await apiClient.post<ApiResponse<ExpenseDto>>("/expenses", payload)).data.data,
  listExpenses: async (params?: ExpenseListParams) => (await apiClient.get<ApiResponse<ExpenseListResponse>>("/expenses", { params })).data.data,
  getExpense: async (expenseId: string) => (await apiClient.get<ApiResponse<ExpenseDto>>(`/expenses/${expenseId}`)).data.data,
  updateExpense: async (
    expenseId: string,
    payload: Partial<{
      categoryId: string;
      amount: number;
      expenseDate: string;
      paymentMethod: ExpensePaymentMethod | null;
      paidByUserId: string | null;
      paymentTimestamp: string | null;
      paymentNotes: string | null;
      notes: string | null;
      status: ExpenseStatus;
      idempotencyKey: string;
    }>
  ) => (await apiClient.patch<ApiResponse<ExpenseDto>>(`/expenses/${expenseId}`, payload)).data.data,
  getExpenseLedger: async (params?: ExpenseLedgerListParams) =>
    (await apiClient.get<ApiResponse<ExpenseLedgerListResponse>>("/expense-ledger", { params })).data.data,
  getExpenseDashboard: async (params?: { plantId?: string; dateFrom?: string; dateTo?: string }) =>
    (await apiClient.get<ApiResponse<ExpenseDashboardDto>>("/expense-dashboard", { params })).data.data,
  getDailyExpenseReport: async (params?: ExpenseReportParams) =>
    (await apiClient.get<ApiResponse<DailyExpenseReportRow[]>>("/expense-reports/daily", { params })).data.data,
  getMonthlyExpenseReport: async (params?: ExpenseReportParams) =>
    (await apiClient.get<ApiResponse<MonthlyExpenseReportRow[]>>("/expense-reports/monthly", { params })).data.data,
  getPlantWiseExpenseReport: async (params?: ExpenseReportParams) =>
    (await apiClient.get<ApiResponse<PlantWiseExpenseReportRow[]>>("/expense-reports/plant-wise", { params })).data.data,
  getExpenseSyncSnapshot: async (params?: { plantId?: string }) =>
    (await apiClient.get<ApiResponse<ExpenseSyncSnapshot>>("/expense-sync", { params })).data.data
};
