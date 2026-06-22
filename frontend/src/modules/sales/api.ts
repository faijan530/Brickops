import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export type SaleStatus = "COMPLETED" | "CANCELLED";
export type SalesLedgerType = "SALE_CREATED" | "STOCK_DEDUCTED" | "INVOICE_GENERATED" | "SALE_CANCELLED" | "STATUS_CHANGED";
export type SalesFilterPaymentStatus = "DUE" | "PAID";

export interface SalesListParams {
  search?: string;
  invoiceNumber?: string;
  salesDateFrom?: string;
  salesDateTo?: string;
  paymentStatus?: SalesFilterPaymentStatus;
  plantId?: string;
  customerId?: string;
  salesStatus?: SaleStatus;
  page?: number;
  pageSize?: number;
}

export interface SalesListSummary {
  salesRecords: number;
  totalBilling: string | number;
  totalReceived: string | number;
  totalDue: string | number;
}

export interface SalesListResponse<T = any> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  summary: SalesListSummary;
}

export interface SalesPdfDownloadResult {
  blob: Blob;
  fileName: string;
}

export interface FinishedStockAvailabilityRow {
  brickSizeId: string;
  availableQuantity: string | number;
  damagedQuantity: string | number;
  updatedAt: string | null;
}

export interface InvoiceListParams {
  plantId?: string;
  customerName?: string;
  invoiceType?: "GST" | "NON_GST";
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export interface SalesLedgerListParams {
  page?: number;
  pageSize?: number;
  ledgerType?: SalesLedgerType;
  actorId?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export const salesApi = {
  createSale: async (payload: any) => (await apiClient.post<ApiResponse<any>>("/sales", payload)).data.data,
  listSales: async (params?: SalesListParams) => (await apiClient.get<ApiResponse<SalesListResponse>>("/sales", { params })).data.data,
  downloadSalesReportPdf: async (params?: Omit<SalesListParams, "page" | "pageSize">): Promise<SalesPdfDownloadResult> => {
    const response = await apiClient.get("/sales/export/pdf", { params, responseType: "blob" });
    const disposition = String(response.headers["content-disposition"] ?? "");
    const match = disposition.match(/filename="([^"]+)"/i);
    return {
      blob: response.data as Blob,
      fileName: match?.[1] ?? "brickops-sales-report.pdf"
    };
  },
  getSale: async (saleId: string) => (await apiClient.get<ApiResponse<any>>(`/sales/${saleId}`)).data.data,
  cancelSale: async (saleId: string, payload: { idempotencyKey: string }) => (await apiClient.post<ApiResponse<any>>(`/sales/${saleId}/cancel`, payload)).data.data,
  getInvoice: async (saleId: string) => (await apiClient.get<ApiResponse<any>>(`/invoices/${saleId}`)).data.data,
  getInvoicePdfUrl: async (saleId: string) => {
    const response = await apiClient.get(`/invoices/${saleId}/pdf`, { responseType: "blob" });
    return URL.createObjectURL(response.data);
  },
  listInvoices: async (params?: InvoiceListParams) => (await apiClient.get<ApiResponse<SalesListResponse>>("/invoices", { params })).data.data,
  getSalesLedger: async (saleId: string, params?: SalesLedgerListParams) =>
    (await apiClient.get<ApiResponse<SalesListResponse>>(`/sales-ledger/${saleId}`, { params })).data.data,
  getFinishedStockAvailability: async (plantId: string, brickSizeIds: string[]) =>
    (
      await apiClient.get<ApiResponse<FinishedStockAvailabilityRow[]>>("/finished-stock/availability", {
        params: { plantId, brickSizeIds: brickSizeIds.join(",") }
      })
    ).data.data
};
