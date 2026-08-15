import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export type PaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
export type MaterialLedgerType = "PURCHASE_IN" | "PRODUCTION_OUT" | "ADJUSTMENT" | "DAMAGE";

export interface InventoryUnitDto {
  id: string;
  name: string;
  code: string;
}

export interface InventoryPlantDto {
  id: string;
  name: string;
}

export interface InventoryMaterialDto {
  id: string;
  name: string;
  unit?: InventoryUnitDto;
}

export interface MaterialStockDto {
  id: string;
  plantId: string;
  materialId: string;
  currentQuantity: string;
  lowStockThreshold: string;
  unitRate?: string | null;
  severity?: "LOW" | "CRITICAL" | "OUT_OF_STOCK" | null;
  shortageQty?: string;
  unit?: InventoryUnitDto;
  plant?: InventoryPlantDto;
  material?: InventoryMaterialDto;
}

export interface MaterialStockSummaryDto {
  totalStockQuantity: string;
  totalStockRows: number;
  lowStockMaterialCount: number;
  byPlant: Array<{ plantId: string; plantName: string; totalStockQuantity: string; materialCount: number }>;
  byMaterial: Array<{ materialId: string; materialName: string; totalStockQuantity: string; plantCount: number }>;
}

export interface MaterialPurchaseDto {
  id: string;
  plantId: string;
  materialId: string;
  vendorId: string;
  quantity: string;
  totalAmount: string;
  paymentStatus: "PAID" | "PARTIAL" | "DUE";
  paidAmount: string;
  dueAmount: string;
  advanceApplied?: string;
  purchaseDate: string;
  material?: InventoryMaterialDto;
  vendor?: { id: string; name: string };
  paymentMethod?: PaymentMethod | null;
  paymentDate?: string | null;
  paymentNotes?: string | null;
  invoiceNumber?: string | null;
  notes?: string | null;
  cashier?: { id: string; name: string; user?: { id: string; fullName: string } | null } | null;
  createdByUser?: { id: string; fullName: string } | null;
}

export interface MaterialLedgerEntryDto {
  id: string;
  plantId: string;
  materialId: string;
  ledgerType: MaterialLedgerType;
  referenceType: "PURCHASE" | "ADJUSTMENT" | "PRODUCTION" | "PAYMENT";
  referenceId?: string | null;
  quantity: string;
  balanceAfter: string;
  notes?: string | null;
  createdAt: string;
  material?: InventoryMaterialDto;
  plant?: InventoryPlantDto;
  createdByUser?: { id: string; fullName: string };
}

export interface InventorySyncSnapshotDto {
  stocks: MaterialStockDto[];
  purchases: MaterialPurchaseDto[];
  lowStock: MaterialStockDto[];
  generatedAt: string;
}

export const listStocks = async (params?: { plantId?: string; lowOnly?: boolean }) =>
  (await apiClient.get<ApiResponse<MaterialStockDto[]>>("/material-stock", { params })).data.data;
export const stockSummary = async (params?: { plantId?: string }) =>
  (await apiClient.get<ApiResponse<MaterialStockSummaryDto>>("/material-stock/summary", { params })).data.data;
export const listPurchases = async (params?: { plantId?: string; page?: number; pageSize?: number }) =>
  (await apiClient.get<ApiResponse<MaterialPurchaseDto[]>>("/material-purchases", { params })).data.data;
export const createPurchase = async (payload: {
  plantId: string;
  vendorId: string;
  materialId: string;
  quantity: number;
  rate: number;
  transportCost?: number;
  paymentStatus: "PAID" | "PARTIAL" | "DUE";
  paidAmount?: number;
  paymentMethod?: PaymentMethod;
  paymentDate?: string;
  paymentNotes?: string;
  invoiceNumber?: string;
  purchaseDate: string;
  notes?: string;
  idempotencyKey: string;
}) => (await apiClient.post<ApiResponse<MaterialPurchaseDto>>("/material-purchases", payload)).data.data;
export const listLedger = async (params?: { plantId?: string; materialId?: string; ledgerType?: MaterialLedgerType; page?: number; pageSize?: number }) =>
  (await apiClient.get<ApiResponse<MaterialLedgerEntryDto[]>>("/material-ledger", { params })).data.data;
export const createAdjustment = async (payload: {
  plantId: string;
  materialId: string;
  adjustmentType: "INCREMENT" | "DECREMENT";
  quantity: number;
  reason: string;
  notes?: string;
  idempotencyKey?: string;
}) => (await apiClient.post<ApiResponse<{ id: string }>>("/material-adjustments", payload)).data.data;
export const listLowStock = async (params?: { plantId?: string }) =>
  (await apiClient.get<ApiResponse<MaterialStockDto[]>>("/low-stock-alerts", { params })).data.data;
export const syncInventorySnapshot = async (params?: { plantId?: string }) =>
  (await apiClient.get<ApiResponse<InventorySyncSnapshotDto>>("/inventory-sync", { params })).data.data;

export const updateLowStockThreshold = async (payload: { stockId: string; lowStockThreshold: number }) =>
  (
    await apiClient.patch<ApiResponse<MaterialStockDto>>(`/material-stock/${payload.stockId}/threshold`, {
      lowStockThreshold: payload.lowStockThreshold
    })
  ).data.data;

export const deletePurchase = async (payload: { id: string; reason: string }) =>
  (await apiClient.delete<ApiResponse<{ success: boolean }>>(`/material-purchases/${payload.id}`, { data: { reason: payload.reason } })).data.data;

export const updateMaterialRate = async (payload: { stockId: string; unitRate: number; reason: string }) =>
  (
    await apiClient.post<ApiResponse<MaterialStockDto>>(`/material-stock/${payload.stockId}/rate`, {
      unitRate: payload.unitRate,
      reason: payload.reason
    })
  ).data.data;
