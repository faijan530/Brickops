import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export type VendorPaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";

export interface VendorDto {
  id: string;
  name: string;
  mobile?: string | null;
  gstin?: string | null;
  address?: string | null;
  district?: string | null;
  state?: string | null;
  notes?: string | null;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
  updatedAt: string;
  openingBalance?: {
    amount: string;
    balanceType: "WE_OWE" | "ADVANCE";
    asOfDate?: string | null;
    remarks?: string | null;
  } | null;
  accountSummary?: {
    totalPurchase: string;
    totalPaid: string;
    currentOutstanding: string;
    availableAdvance: string;
    lastPaymentDate?: string | null;
    lastPurchaseDate?: string | null;
    updatedAt?: string;
  } | null;
}

export interface VendorSummaryDto {
  id: string;
  vendorId: string;
  totalPurchase: string;
  totalPaid: string;
  currentOutstanding: string;
  availableAdvance?: string;
  lastPaymentDate?: string | null;
  lastPurchaseDate?: string | null;
  updatedAt: string;
}

export interface VendorLedgerDto {
  id: string;
  vendorId: string;
  referenceId?: string | null;
  referenceType?: "PURCHASE" | "ADJUSTMENT" | "PRODUCTION" | "PAYMENT" | "OPENING_BALANCE" | "ADVANCE_SETTLEMENT";
  entryType: "PURCHASE" | "PAYMENT" | "ADJUSTMENT" | "OPENING_BALANCE" | "ADVANCE_APPLIED" | "ADVANCE_REVERSAL";
  debit: string;
  credit: string;
  balanceAfter: string;
  paymentMethod?: VendorPaymentMethod;
  paymentDate?: string;
  paidByUser?: {
    id: string;
    fullName: string;
    role?: string;
  } | null;
  createdByUser?: {
    id: string;
    fullName: string;
    role?: string;
  } | null;
  cashier?: {
    id: string;
    user?: {
      id: string;
      fullName: string;
    } | null;
  } | null;
  notes?: string | null;
  createdAt: string;
  purchaseMeta?: {
    invoiceNumber?: string | null;
    purchaseDate?: string;
    materialName?: string;
    quantity?: string | number;
    rate?: string | number;
    paidAmount?: string | number;
    dueAmount?: string | number;
    advanceApplied?: string | number;
    paymentStatus?: "PAID" | "PARTIAL" | "DUE";
    unitLabel?: string | null;
    paymentMethod?: VendorPaymentMethod | null;
    notes?: string | null;
  } | null;
}
export interface VendorLedgerListDto {
  rows: VendorLedgerDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface VendorPaymentDto {
  id: string;
  vendorId: string;
  amount: string;
  paymentMethod: VendorPaymentMethod;
  paymentDate: string;
  purpose?: "AUTO" | "ADVANCE";
  notes?: string | null;
  paidByUser?: {
    id: string;
    fullName: string;
    role?: {
      name: string;
    } | null;
  } | null;
  cashierId?: string | null;
  plantId?: string | null;
  cashier?: {
    id: string;
    user?: {
      id: string;
      fullName: string;
    } | null;
  } | null;
  createdAt: string;
}

export interface VendorDashboardDto {
  totalPurchase: string;
  totalPaid: string;
  totalOutstanding: string;
  availableAdvance?: string;
  outstandingVendors: number;
  latestPayments: Array<{ id: string; amount: string; paymentDate: string; vendor: { id: string; name: string } }>;
}

export const listVendors = async (params?: { search?: string; status?: "ACTIVE" | "INACTIVE" | "ALL"; page?: number; pageSize?: number }) =>
  (await apiClient.get<ApiResponse<VendorDto[]>>("/vendors", { params })).data.data;

export const getVendor = async (id: string) => (await apiClient.get<ApiResponse<VendorDto>>(`/vendors/${id}`)).data.data;

export const createVendor = async (payload: Omit<Partial<VendorDto>, "openingBalance"> & {
  name: string;
  openingBalance?: {
    amount: number;
    balanceType: "WE_OWE" | "ADVANCE";
    asOfDate?: string;
    remarks?: string;
  };
}) => (await apiClient.post<ApiResponse<VendorDto>>("/vendors", payload)).data.data;

export const updateVendor = async (id: string, payload: Partial<VendorDto>) =>
  (await apiClient.patch<ApiResponse<unknown>>(`/vendors/${id}`, payload)).data.data;

export const disableVendor = async (id: string) => (await apiClient.delete<ApiResponse<unknown>>(`/vendors/${id}`)).data.data;

export const getVendorSummary = async (vendorId: string) =>
  (await apiClient.get<ApiResponse<VendorSummaryDto | null>>(`/vendor-summary/${vendorId}`)).data.data;

export const getOutstandingList = async (params?: { page?: number; pageSize?: number }) =>
  (await apiClient.get<ApiResponse<Array<VendorSummaryDto & { vendor: VendorDto }>>>("/vendor-summary", { params })).data.data;

export const getVendorFinancialDashboard = async () =>
  (await apiClient.get<ApiResponse<VendorDashboardDto>>("/vendor-summary/dashboard")).data.data;

export const getVendorLedger = async (
  vendorId: string,
  params?: {
    page?: number;
    pageSize?: number;
    entryType?: "PURCHASE" | "PAYMENT" | "ADJUSTMENT" | "OPENING_BALANCE" | "ADVANCE_APPLIED" | "ADVANCE_REVERSAL";
    dateFrom?: string;
    dateTo?: string;
    referenceType?: "PURCHASE" | "ADJUSTMENT" | "PRODUCTION" | "PAYMENT" | "OPENING_BALANCE" | "ADVANCE_SETTLEMENT";
    referenceId?: string;
  }
) =>
  (await apiClient.get<ApiResponse<VendorLedgerListDto>>(`/vendor-ledger/${vendorId}`, { params })).data.data;

export const createVendorAdjustment = async (payload: {
  vendorId: string;
  direction: "DEBIT" | "CREDIT";
  amount: number;
  adjustmentDate: string;
  notes?: string;
  idempotencyKey?: string;
}) => (await apiClient.post<ApiResponse<VendorLedgerDto>>("/vendor-ledger/adjustments", payload)).data.data;

export const createVendorPayment = async (payload: {
  vendorId: string;
  amount: number;
  paymentMethod: VendorPaymentMethod;
  paymentDate: string;
  notes?: string;
  idempotencyKey?: string;
  cashierId?: string;
  plantId?: string;
  purpose?: "AUTO" | "ADVANCE";
}) => (await apiClient.post<ApiResponse<VendorPaymentDto>>("/vendor-payments", payload)).data.data;

export const listVendorPayments = async (params?: { page?: number; pageSize?: number; vendorId?: string }) =>
  (await apiClient.get<ApiResponse<VendorPaymentDto[]>>("/vendor-payments", { params })).data.data;

export const getVendorSyncSnapshot = async () =>
  (await apiClient.get<ApiResponse<{ vendors: VendorDto[]; summaries: VendorSummaryDto[]; recentPayments: VendorPaymentDto[]; generatedAt: string }>>("/vendor-sync")).data.data;

export const reverseVendorPayment = async (id: string, payload: { reason: string }) =>
  (await apiClient.post<ApiResponse<unknown>>(`/vendor-payments/${id}/reverse`, payload)).data.data;

