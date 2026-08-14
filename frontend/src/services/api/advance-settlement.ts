import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export interface AdvanceSettlementDto {
  id: string;
  tenantId: string;
  vendorId?: string | null;
  customerId?: string | null;
  materialPurchaseId?: string | null;
  saleId?: string | null;
  settledAmount: string;
  settlementDate: string;
  status: "ACTIVE" | "REVERSED";
  reversedAt?: string | null;
  reversalReason?: string | null;
  createdAt: string;
  updatedAt: string;
  vendor?: { id: string; name: string } | null;
  customer?: { id: string; name: string } | null;
  materialPurchase?: { id: string; invoiceNumber?: string | null } | null;
  sale?: { id: string; invoiceNumber?: string | null } | null;
}

export interface ListAdvanceSettlementsParams {
  vendorId?: string;
  customerId?: string;
  status?: "ACTIVE" | "REVERSED";
  page?: number;
  pageSize?: number;
}

export interface ListAdvanceSettlementsResponse {
  rows: AdvanceSettlementDto[];
  total: number;
  page: number;
  pageSize: number;
}

export const listAdvanceSettlements = async (params?: ListAdvanceSettlementsParams) =>
  (await apiClient.get<ApiResponse<ListAdvanceSettlementsResponse>>("/advance-settlements", { params })).data.data;

export const getAdvanceSettlementById = async (id: string) =>
  (await apiClient.get<ApiResponse<AdvanceSettlementDto>>(`/advance-settlements/${id}`)).data.data;

export const reverseAdvanceSettlement = async (id: string, payload: { reason: string }) =>
  (await apiClient.post<ApiResponse<AdvanceSettlementDto>>(`/advance-settlements/${id}/reverse`, payload)).data.data;
