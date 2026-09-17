import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

export type SaleStatus = "COMPLETED" | "CANCELLED";
export type SalesLedgerType = "SALE_CREATED" | "STOCK_DEDUCTED" | "INVOICE_GENERATED" | "SALE_CANCELLED" | "STATUS_CHANGED";
export type SalesFilterPaymentStatus = "DUE" | "PAID";
export type PricingTaxMode = "EXCLUSIVE_OF_TAX" | "INCLUSIVE_OF_TAX";
export type GstTaxability = "TAXABLE" | "EXEMPT" | "NIL_RATED" | "NON_GST";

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

export interface SaleMaterialOption {
  materialId: string;
  name: string;
  unitId: string;
  unitName: string;
  unitCode: string;
  isSellable: boolean;
  defaultSaleRate: string | null;
  salesDescription: string | null;
  hsnCode: string | null;
  defaultGstRate: string | null;
  currentQuantity: string;
  averageUnitCost: string | null;
  inventoryValue: string | null;
  costMethod: string | null;
  isTrusted: boolean | null;
  costStatus: "TRUSTED" | "NEEDS_CONFIRMATION" | "UNKNOWN";
}

export interface GstTaxPreviewLine {
  lineIndex: number;
  itemType: "FINISHED_GOOD" | "MATERIAL";
  brickSizeId: string | null;
  materialId: string | null;
  itemName: string;
  hsnCode: string | null;
  taxability: GstTaxability;
  quantity: string | number;
  rate: string | number;
  lineAmount: string | number;
  taxableValue: string | number;
  gstRate: string | number;
  cgstRate: string | number;
  cgstAmount: string | number;
  sgstRate: string | number;
  sgstAmount: string | number;
  igstRate: string | number;
  igstAmount: string | number;
  taxAmount: string | number;
}

export interface GstTaxPreview {
  taxEngineVersion: "GST_V2";
  documentType: "TAX_INVOICE" | "NON_GST_INVOICE" | "BILL_OF_SUPPLY";
  pricingTaxMode: PricingTaxMode;
  invoiceType: "GST" | "NON_GST";
  subtotalAmount: string | number;
  transportCharge: string | number;
  taxableAmount: string | number;
  gstAmount: string | number;
  totalAmount: string | number;
  sellerGstin: string | null;
  sellerLegalName: string | null;
  sellerAddress: string | null;
  sellerStateCode: string | null;
  buyerGstin: string | null;
  buyerName: string | null;
  buyerAddress: string | null;
  buyerStateCode: string | null;
  placeOfSupplyStateCode: string | null;
  cgstAmount: string | number;
  sgstAmount: string | number;
  igstAmount: string | number;
  lines: GstTaxPreviewLine[];
}

export interface GstSetupItem {
  id: string;
  name: string;
  hsnCode: string | null;
  gstRate: string | null;
  taxability: GstTaxability | null;
  effectiveFrom: string | null;
  sourceNote: string | null;
  ready: boolean;
}

export interface GstSetup {
  registration: null | {
    id: string;
    gstRegistered: boolean;
    gstin: string | null;
    legalName: string;
    tradeName: string | null;
    address: string | null;
    stateCode: string;
    brickTaxScheme: string | null;
    defaultBrickHsnCode: string | null;
    defaultBrickGstRate: string | null;
    effectiveFrom: string;
    effectiveTo: string | null;
  };
  readiness: {
    registrationReady: boolean;
    bricksReady: number;
    bricksTotal: number;
    materialsReady: number;
    materialsTotal: number;
    ready: boolean;
    gstBillingReady?: boolean;
    warnings?: string[];
  };
  bricks: GstSetupItem[];
  materials: GstSetupItem[];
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

export interface InvoiceListSummary {
  invoiceRecords: number;
  totalInvoiced: string | number;
  collected: string | number;
  outstanding: string | number;
}

export interface InvoiceListResponse<T = any> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  summary: InvoiceListSummary;
}

export interface InvoiceProfile {
  id: string | null;
  tenantId: string;
  plantId: string;
  businessName: string;
  legalName: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  district: string | null;
  state: string;
  stateCode: string | null;
  postalCode: string;
  phone: string | null;
  email: string | null;
  invoiceTerms: string | null;
  gstin: string | null;
  saved: boolean;
  readiness: { ready: boolean; missingRequired: string[] };
}

export interface UpdateInvoiceProfilePayload {
  plantId: string;
  businessName: string;
  legalName?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  district?: string | null;
  state: string;
  stateCode?: string | null;
  postalCode: string;
  phone?: string | null;
  email?: string | null;
  invoiceTerms?: string | null;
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
  taxPreview: async (payload: any) => (await apiClient.post<ApiResponse<GstTaxPreview>>("/sales/tax-preview", payload)).data.data,
  getGstSetup: async (plantId: string) => (await apiClient.get<ApiResponse<GstSetup>>("/sales/gst/setup", { params: { plantId } })).data.data,
  updateGstRegistration: async (payload: {
    plantId: string;
    gstRegistered: boolean;
    gstin?: string | null;
    legalName: string;
    tradeName?: string | null;
    address?: string | null;
    stateCode: string;
    brickTaxScheme?: string | null;
    defaultBrickHsnCode?: string | null;
    defaultBrickGstRate?: number | null;
    effectiveFrom?: string;
  }) => (await apiClient.put<ApiResponse<any>>("/sales/gst/registration", payload)).data.data,
  updateGstItemProfile: async (payload: {
    itemType: "FINISHED_GOOD" | "MATERIAL";
    brickSizeId?: string | null;
    materialId?: string | null;
    hsnCode: string;
    taxability: GstTaxability;
    gstRate: number;
    effectiveFrom?: string;
    sourceNote?: string | null;
  }) => (await apiClient.put<ApiResponse<any>>("/sales/gst/item-profile", payload)).data.data,
  listSales: async (params?: SalesListParams) => (await apiClient.get<ApiResponse<SalesListResponse>>("/sales", { params })).data.data,
  downloadSalesReportPdf: async (params?: Omit<SalesListParams, "page" | "pageSize">): Promise<SalesPdfDownloadResult> => {
    const response = await apiClient.get("/sales/export/pdf", { params, responseType: "blob" });
    const disposition = String(response.headers["content-disposition"] ?? "");
    const match = disposition.match(/filename="([^"]+)"/i);
    return { blob: response.data as Blob, fileName: match?.[1] ?? "brickops-sales-report.pdf" };
  },
  getSale: async (saleId: string) => (await apiClient.get<ApiResponse<any>>(`/sales/${saleId}`)).data.data,
  cancelSale: async (saleId: string, payload: { idempotencyKey: string }) => (await apiClient.post<ApiResponse<any>>(`/sales/${saleId}/cancel`, payload)).data.data,
  getInvoice: async (saleId: string) => (await apiClient.get<ApiResponse<any>>(`/invoices/${saleId}`)).data.data,
  getInvoicePdfUrl: async (saleId: string) => {
    const response = await apiClient.get(`/invoices/${saleId}/pdf`, { responseType: "blob" });
    return URL.createObjectURL(response.data);
  },
  listInvoices: async (params?: InvoiceListParams) => (await apiClient.get<ApiResponse<InvoiceListResponse>>("/invoices", { params })).data.data,
  getInvoiceProfile: async (plantId: string) =>
    (await apiClient.get<ApiResponse<InvoiceProfile>>("/invoices/profile", { params: { plantId } })).data.data,
  updateInvoiceProfile: async (payload: UpdateInvoiceProfilePayload) =>
    (await apiClient.put<ApiResponse<InvoiceProfile>>("/invoices/profile", payload)).data.data,
  getSalesLedger: async (saleId: string, params?: SalesLedgerListParams) =>
    (await apiClient.get<ApiResponse<SalesListResponse>>(`/sales-ledger/${saleId}`, { params })).data.data,
  getFinishedStockAvailability: async (plantId: string, brickSizeIds: string[]) =>
    (
      await apiClient.get<ApiResponse<FinishedStockAvailabilityRow[]>>("/finished-stock/availability", {
        params: { plantId, brickSizeIds: brickSizeIds.join(",") }
      })
    ).data.data,
  getSaleMaterials: async (plantId: string, includeNonSellable = false) =>
    (
      await apiClient.get<ApiResponse<SaleMaterialOption[]>>("/sales/materials/options", {
        params: { plantId, includeNonSellable: includeNonSellable ? "true" : "false" }
      })
    ).data.data,
  updateSaleMaterialConfig: async (materialId: string, payload: {
    isSellable: boolean;
    defaultSaleRate?: number | null;
    salesDescription?: string | null;
    hsnCode?: string | null;
    defaultGstRate?: number | null;
  }) => (await apiClient.patch<ApiResponse<any>>(`/sales/materials/${materialId}/config`, payload)).data.data,
  setSaleMaterialValuationBaseline: async (materialId: string, payload: { plantId: string; unitCost: number; reason: string }) =>
    (await apiClient.patch<ApiResponse<any>>(`/sales/materials/${materialId}/valuation-baseline`, payload)).data.data
};