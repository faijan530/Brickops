import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export type SaleStatus = "DRAFT" | "CONFIRMED" | "DISPATCHED" | "DELIVERED" | "COMPLETED" | "CANCELLED";
export type DispatchStatus = "PENDING" | "LOADING" | "IN_TRANSIT" | "DELIVERED";

export interface SalesListParams {
  search?: string;
  invoiceNumber?: string;
  salesDateFrom?: string;
  salesDateTo?: string;
  plantId?: string;
  customerId?: string;
  salesStatus?: SaleStatus;
  page?: number;
  pageSize?: number;
}

export interface SalesListResponse<T = any> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface FinishedStockAvailabilityRow {
  brickSizeId: string;
  availableQuantity: string | number;
  damagedQuantity: string | number;
  updatedAt: string | null;
}

export interface DispatchListParams {
  plantId?: string;
  saleId?: string;
  vehicleSearch?: string;
  driverSearch?: string;
  dispatchStatus?: DispatchStatus;
  dispatchDateFrom?: string;
  dispatchDateTo?: string;
  page?: number;
  pageSize?: number;
}

export interface DeliveryListParams {
  plantId?: string;
  saleId?: string;
  dispatchId?: string;
  deliveredBy?: string;
  search?: string;
  deliveredAtFrom?: string;
  deliveredAtTo?: string;
  page?: number;
  pageSize?: number;
}

export const salesApi = {
  createSale: async (payload: any) => (await apiClient.post<ApiResponse<any>>("/sales", payload)).data.data,
  listSales: async (params?: SalesListParams) => (await apiClient.get<ApiResponse<SalesListResponse>>("/sales", { params })).data.data,
  getSale: async (saleId: string) => (await apiClient.get<ApiResponse<any>>(`/sales/${saleId}`)).data.data,
  updateSaleStatus: async (
    saleId: string,
    payload: { salesStatus: Exclude<SaleStatus, "DRAFT">; idempotencyKey: string; expectedStatusVersion?: number }
  ) => (await apiClient.patch<ApiResponse<any>>(`/sales/${saleId}/status`, payload)).data.data,
  createDispatch: async (payload: any) => (await apiClient.post<ApiResponse<any>>("/dispatches", payload)).data.data,
  updateDispatchStatus: async (
    dispatchId: string,
    payload: { dispatchStatus: Exclude<DispatchStatus, "PENDING">; idempotencyKey: string; expectedStatusVersion?: number }
  ) => (await apiClient.patch<ApiResponse<any>>(`/dispatches/${dispatchId}/status`, payload)).data.data,
  createDelivery: async (payload: any) => (await apiClient.post<ApiResponse<any>>("/deliveries", payload)).data.data,
  getInvoice: async (saleId: string) => (await apiClient.get<ApiResponse<any>>(`/invoices/${saleId}`)).data.data,
  getDispatchDashboard: async () => (await apiClient.get<ApiResponse<any>>("/dispatch-dashboard/summary")).data.data,
  getSalesLedger: async (saleId: string) => (await apiClient.get<ApiResponse<any[]>>(`/sales-ledger/${saleId}`)).data.data,
  getFinishedStockAvailability: async (plantId: string, brickSizeIds: string[]) =>
    (
      await apiClient.get<ApiResponse<FinishedStockAvailabilityRow[]>>("/finished-stock/availability", {
        params: { plantId, brickSizeIds: brickSizeIds.join(",") }
      })
    ).data.data,
  listDispatches: async (params?: DispatchListParams) => (await apiClient.get<ApiResponse<SalesListResponse>>("/dispatches", { params })).data.data,
  getDispatch: async (dispatchId: string) => (await apiClient.get<ApiResponse<any>>(`/dispatches/${dispatchId}`)).data.data,
  listDeliveries: async (params?: DeliveryListParams) => (await apiClient.get<ApiResponse<SalesListResponse>>("/deliveries", { params })).data.data,
  getDelivery: async (deliveryId: string) => (await apiClient.get<ApiResponse<any>>(`/deliveries/${deliveryId}`)).data.data
};
