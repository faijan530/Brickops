import { apiClient } from "@/services/api/client";

export interface LabourCategoryDto {
  id: string;
  tenantId: string;
  name: string;
  description?: string | null;
  status: "ACTIVE" | "INACTIVE";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export function extractCategoryList(res: any): any[] {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.data?.data)) return res.data.data;
  if (Array.isArray(res.data?.items)) return res.data.items;
  if (Array.isArray(res.data?.data?.items)) return res.data.data.items;
  if (Array.isArray(res.items)) return res.items;
  return [];
}

export const labourCategoryApi = {
  async listCategories(params?: { status?: string; search?: string; page?: number; pageSize?: number }) {
    const res = await apiClient.get("/labour-categories", { params });
    return res.data as { success: boolean; data: { items: LabourCategoryDto[]; total: number } };
  },
  async createCategory(payload: { name: string; description?: string }) {
    const res = await apiClient.post("/labour-categories", payload);
    return res.data as { success: boolean; data: LabourCategoryDto };
  },
  async updateCategory(id: string, payload: { name?: string; description?: string }) {
    const res = await apiClient.patch(`/labour-categories/${id}`, payload);
    return res.data as { success: boolean; data: LabourCategoryDto };
  },
  async updateStatus(id: string, status: "ACTIVE" | "INACTIVE") {
    const res = await apiClient.patch(`/labour-categories/${id}/status`, { status });
    return res.data as { success: boolean; data: LabourCategoryDto };
  }
};
export type LabourEntryMode = "DAY_WISE" | "CUSTOM_WORK";
export type LabourWorkType = "FULL_DAY" | "HALF_DAY" | "QUARTER_DAY" | "CUSTOM";
export type LabourLedgerEntryType = "OPENING_BALANCE" | "WORK" | "PAYMENT" | "WORK_REVERSAL" | "PAYMENT_REVERSAL" | "ADJUSTMENT";
export type LabourWorkStatus = "ACTIVE" | "REVERSED";
export type LabourPaymentStatus = "ACTIVE" | "REVERSED";
export type PaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";

export interface LabourAccountSummaryDto {
  id: string;
  tenantId: string;
  plantId: string;
  labourId: string;
  openingBalance: string | number;
  totalWorkAmount: string | number;
  totalPaidAmount: string | number;
  currentOutstanding: string | number;
  lastWorkDate?: string | null;
  lastPaymentDate?: string | null;
  updatedAt: string;
}

export interface LabourDto {
  id: string;
  tenantId: string;
  plantId: string;
  name: string;
  mobile?: string | null;
  defaultCategoryId?: string | null;
  defaultLabourCategoryId?: string | null;
  defaultDailyRate?: string | number | null;
  openingBalance: string | number;
  joiningDate?: string | null;
  address?: string | null;
  remarks?: string | null;
  status: "ACTIVE" | "INACTIVE";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  plant?: { id: string; name: string };
  defaultCategory?: { id: string; name: string };
  defaultLabourCategory?: { id: string; name: string };
  createdByUser?: { id: string; fullName: string };
  accountSummary?: LabourAccountSummaryDto | null;
}

export interface LabourWorkEntryDto {
  id: string;
  tenantId: string;
  plantId: string;
  labourId: string;
  workDate: string;
  categoryId?: string | null;
  labourCategoryId?: string | null;
  entryMode?: LabourEntryMode;
  workType: LabourWorkType;
  rate: string | number;
  calculatedAmount: string | number;
  finalAmount: string | number;
  remarks?: string | null;
  status: LabourWorkStatus;
  idempotencyKey?: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  labour?: { id: string; name: string; mobile?: string | null };
  plant?: { id: string; name: string };
  category?: { id: string; name: string };
  labourCategory?: { id: string; name: string };
  createdByUser?: { id: string; fullName: string };
}

export interface LabourPaymentDto {
  id: string;
  tenantId: string;
  plantId: string;
  labourId: string;
  paymentDate: string;
  amount: string | number;
  paymentMethod: PaymentMethod;
  cashierId?: string | null;
  remarks?: string | null;
  status: LabourPaymentStatus;
  reversalOfPaymentId?: string | null;
  idempotencyKey?: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  labour?: { id: string; name: string; mobile?: string | null };
  plant?: { id: string; name: string };
  cashier?: { id: string; user?: { id: string; fullName: string } };
  createdByUser?: { id: string; fullName: string };
}

export interface LabourLedgerDto {
  id: string;
  tenantId: string;
  plantId: string;
  labourId: string;
  entryType: LabourLedgerEntryType;
  referenceType: string;
  referenceId?: string | null;
  workAmount: string | number;
  paidAmount: string | number;
  balanceAfter: string | number;
  transactionDate: string;
  remarks?: string | null;
  reversalOfLedgerId?: string | null;
  idempotencyKey?: string | null;
  createdBy: string;
  createdAt: string;
  cashierName?: string | null;
  createdByUser?: { id: string; fullName: string };
}

export interface LabourOverviewDto {
  activeLabourCount: number;
  todayWorkedCount: number;
  todayWorkAmount: number;
  todayPaymentsAmount: number;
  totalOutstanding: number;
  recentWorkEntries: LabourWorkEntryDto[];
  recentPayments: LabourPaymentDto[];
  highestOutstandingAccounts: LabourAccountSummaryDto[];
}

export interface CreateLabourInput {
  plantId: string;
  name: string;
  mobile?: string;
  defaultCategoryId?: string;
  defaultDailyRate?: number;
  openingBalance?: number;
  joiningDate?: string;
  address?: string;
  remarks?: string;
}

export interface UpdateLabourInput {
  name?: string;
  mobile?: string;
  defaultCategoryId?: string;
  defaultDailyRate?: number;
  joiningDate?: string;
  address?: string;
  remarks?: string;
  status?: "ACTIVE" | "INACTIVE";
}

export interface CreateWorkEntryInput {
  plantId: string;
  labourId: string;
  workDate: string;
  categoryId: string;
  entryMode?: LabourEntryMode;
  workType?: LabourWorkType;
  rate?: number;
  calculatedAmount?: number;
  finalAmount: number;
  remarks?: string;
  idempotencyKey?: string;
}

export interface BulkWorkEntryInput {
  plantId: string;
  workDate: string;
  categoryId: string;
  entries: Array<{
    labourId: string;
    entryMode?: LabourEntryMode;
    workType?: LabourWorkType;
    rate?: number;
    calculatedAmount?: number;
    finalAmount: number;
    remarks?: string;
  }>;
  idempotencyKey?: string;
}

export interface CreateLabourPaymentInput {
  plantId: string;
  labourId: string;
  paymentDate: string;
  amount: number;
  paymentMethod: PaymentMethod;
  cashierId?: string;
  remarks?: string;
  idempotencyKey?: string;
}

export const labourApi = {
  // Labour Master
  listLabours: async (params?: { page?: number; pageSize?: number; plantId?: string; status?: string; search?: string }) => {
    const response = await apiClient.get("/labour/master", { params });
    return response.data;
  },

  getLabourById: async (id: string) => {
    const response = await apiClient.get(`/labour/master/${id}`);
    return response.data;
  },

  createLabour: async (data: CreateLabourInput) => {
    const response = await apiClient.post("/labour/master", data);
    return response.data;
  },

  updateLabour: async (id: string, data: UpdateLabourInput) => {
    const response = await apiClient.patch(`/labour/master/${id}`, data);
    return response.data;
  },

  // Work Entries
  createWorkEntry: async (data: CreateWorkEntryInput) => {
    const response = await apiClient.post("/labour/work", data);
    return response.data;
  },

  createBulkWorkEntries: async (data: BulkWorkEntryInput) => {
    const response = await apiClient.post("/labour/work/bulk", data);
    return response.data;
  },

  reverseWorkEntry: async (id: string, reason: string) => {
    const response = await apiClient.post(`/labour/work/${id}/reverse`, { reason });
    return response.data;
  },

  listWorkEntries: async (params?: { page?: number; pageSize?: number; plantId?: string; labourId?: string; categoryId?: string; fromDate?: string; toDate?: string }) => {
    const response = await apiClient.get("/labour/work", { params });
    return response.data;
  },

  // Payments
  createPayment: async (data: CreateLabourPaymentInput) => {
    const response = await apiClient.post("/labour/payments", data);
    return response.data;
  },

  reversePayment: async (id: string, reason: string) => {
    const response = await apiClient.post(`/labour/payments/${id}/reverse`, { reason });
    return response.data;
  },

  listPayments: async (params?: { page?: number; pageSize?: number; plantId?: string; labourId?: string; paymentMethod?: string; cashierId?: string; fromDate?: string; toDate?: string }) => {
    const response = await apiClient.get("/labour/payments", { params });
    return response.data;
  },

  // Ledger History
  getLedger: async (labourId: string, params?: { page?: number; pageSize?: number; fromDate?: string; toDate?: string; entryType?: string }) => {
    const response = await apiClient.get(`/labour/${labourId}/ledger`, { params });
    return response.data;
  },

  // Overview & Reports
  getOverview: async (plantId?: string) => {
    const response = await apiClient.get("/labour/overview", { params: { plantId } });
    return response.data;
  },

  getOutstandingReport: async (plantId?: string) => {
    const response = await apiClient.get("/labour/reports/outstanding", { params: { plantId } });
    return response.data;
  },

  getCategoryCostReport: async (params?: { plantId?: string; fromDate?: string; toDate?: string }) => {
    const response = await apiClient.get("/labour/reports/category-cost", { params });
    return response.data;
  }
};
