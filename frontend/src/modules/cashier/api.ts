import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export interface CashierDto {
  id: string;
  tenantId: string;
  plantId: string;
  userId: string;
  openingBalance: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    fullName: string;
    email?: string | null;
    mobile: string;
  };
  plant: {
    id: string;
    name: string;
  };
  totalCredit: string;
  totalFundsAdded?: string;
  totalDebit: string;
  currentBalance: string;
}

export type CashierLedgerTransactionType =
  | "OPENING_BALANCE"
  | "CUSTOMER_PAYMENT"
  | "CUSTOMER_PAYMENT_REVERSAL"
  | "EXPENSE"
  | "EXPENSE_REVERSAL"
  | "MANUAL_CREDIT"
  | "MANUAL_DEBIT";

export type CashierFundingSourceType =
  | "OWNER_CONTRIBUTION"
  | "LOAN_RECEIVED"
  | "ACCOUNT_TRANSFER"
  | "OTHER_RECEIPT";

export type CashierLedgerStatus = "ACTIVE" | "REVERSED";

export interface CashierLedgerDto {
  id: string;
  tenantId: string;
  plantId: string;
  cashierId: string;
  transactionType: CashierLedgerTransactionType;
  referenceType: string;
  referenceId?: string | null;
  creditAmount: string;
  debitAmount: string;
  transactionDate: string;
  status: CashierLedgerStatus;
  remarks?: string | null;
  createdBy: string;
  reversalOfLedgerId?: string | null;
  idempotencyKey?: string | null;
  createdAt: string;
  runningBalance: string;
  fundingSourceType?: CashierFundingSourceType;
  createdByUser: {
    id: string;
    fullName: string;
  };
}

export interface CashierSummaryDto {
  openingBalance: string;
  totalCredit: string;
  totalFundsAdded?: string;
  totalDebit: string;
  currentBalance: string;
}

export const listCashiers = async (params?: { plantId?: string }) => {
  const response = await apiClient.get<ApiResponse<CashierDto[]>>("/cashiers", { params });
  return response.data.data;
};

export const createCashier = async (payload: {
  userId: string;
  plantId: string;
  openingBalance: number;
  isActive?: boolean;
}) => {
  const response = await apiClient.post<ApiResponse<CashierDto>>("/cashiers", payload);
  return response.data.data;
};

export const updateCashier = async (id: string, payload: { isActive: boolean }) => {
  const response = await apiClient.patch<ApiResponse<CashierDto>>(`/cashiers/${id}`, payload);
  return response.data.data;
};

export const getCashierSummary = async (id: string) => {
  const response = await apiClient.get<ApiResponse<CashierSummaryDto>>(`/cashiers/${id}/summary`);
  return response.data.data;
};

export const getCashierLedger = async (
  id: string,
  params?: {
    page?: number;
    pageSize?: number;
    transactionType?: CashierLedgerTransactionType;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }
) => {
  const response = await apiClient.get<
    ApiResponse<{ rows: CashierLedgerDto[]; total: number; page: number; pageSize: number }>
  >(`/cashiers/${id}/ledger`, { params });
  return response.data.data;
};

export interface CashierFundingDto {
  id: string;
  ledgerId: string;
  cashierId: string;
  sourceType: CashierFundingSourceType;
  sourceName: string;
  amount: string;
  transactionDate: string;
  referenceNumber?: string | null;
  remarks?: string | null;
  duplicate: boolean;
}

export const addCashierFunds = async (
  cashierId: string,
  payload: {
    sourceType: CashierFundingSourceType;
    sourceName: string;
    amount: number;
    transactionDate: string;
    referenceNumber?: string;
    remarks?: string;
    idempotencyKey: string;
  }
) => {
  const response = await apiClient.post<ApiResponse<CashierFundingDto>>(
    `/cashiers/${cashierId}/funds`,
    payload
  );
  return response.data.data;
};

export interface EligibleUserDto {
  id: string;
  fullName: string;
  email?: string | null;
  mobile: string;
  roleName: string;
  plants: string[];
}

export const listEligibleUsers = async (plantId?: string) => {
  const response = await apiClient.get<ApiResponse<EligibleUserDto[]>>("/cashiers/users", {
    params: plantId ? { plantId } : undefined
  });
  return response.data.data;
};

export interface CashHandoverDto {
  id: string;
  tenantId: string;
  cashierId: string;
  amount: string;
  receivedByUserId: string;
  handoverDate: string;
  remarks?: string | null;
  createdBy: string;
  createdAt: string;
}

export const recordCashHandover = async (payload: {
  cashierId: string;
  amount: number;
  receivedByUserId: string;
  handoverDate: string;
  remarks?: string;
}) => {
  const response = await apiClient.post<ApiResponse<CashHandoverDto>>("/cashiers/handovers", payload);
  return response.data.data;
};
