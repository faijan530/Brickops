import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";

const fileNameFromDisposition = (disposition: string, fallback: string) => {
  const utf8 = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (utf8) {
    try {
      return decodeURIComponent(utf8.replace(/^["']|["']$/g, ""));
    } catch {
      // Fall back to the ASCII filename below.
    }
  }
  const ascii = disposition.match(/filename="([^"]+)"/i)?.[1];
  return ascii || fallback;
};

export type CustomerPaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
export type CustomerReceivablePaymentStatus = "DUE" | "PAID";
export type CustomerPaymentStatus = "ACTIVE" | "REVERSED";

export interface CustomerDto {
  id: string;
  name: string;
  mobile?: string | null;
  gstin?: string | null;
  address?: string | null;
  district?: string | null;
  state?: string | null;
  deliveryNotes?: string | null;
  transportNotes?: string | null;
  creditLimit?: string | null;
  notes?: string | null;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
  updatedAt: string;
}

export interface CustomerSummaryDto {
  id: string;
  customerId: string;
  totalSales: string;
  totalReceived: string;
  currentOutstanding: string;
  availableAdvance?: string;
  lastPaymentDate?: string | null;
  lastSaleDate?: string | null;
  updatedAt: string;
}

export interface CustomerLedgerSaleItemDto {
  id: string;
  brickSizeId?: string;
  brickName: string;
  brickCode?: string;
  quantity: string | number;
  rate: string | number;
  amount: string | number;
}

export interface CustomerLedgerSaleDto {
  id: string;
  invoiceNumber?: string | null;
  salesDate?: string;
  subtotalAmount: string | number;
  transportCharge: string | number;
  taxableAmount?: string | number;
  gstAmount?: string | number;
  totalAmount: string | number;
  paidAmount?: string | number;
  dueAmount?: string | number;
  salesStatus?: string;
  paymentStatus?: string;
  transportNotes?: string | null;
  notes?: string | null;
  plant?: { id: string; name: string } | null;
  items: CustomerLedgerSaleItemDto[];
}

export interface CustomerLedgerDto {
  id: string;
  customerId: string;
  referenceId?: string | null;
  referenceType?: "SALE" | "ADJUSTMENT" | "PAYMENT" | "ADVANCE_SETTLEMENT";
  entryType: "SALE" | "PAYMENT" | "ADJUSTMENT" | "ADVANCE_APPLIED";
  debit: string;
  credit: string;
  balanceAfter: string;
  paymentMethod?: CustomerPaymentMethod;
  paymentDate?: string;
  paymentStatus?: CustomerPaymentStatus;
  reversedAt?: string | null;
  reversalReason?: string | null;
  linkedSaleId?: string | null;
  sale?: CustomerLedgerSaleDto | null;
  actor?: { id: string; fullName: string; role?: string | null } | null;
  receivedByUser?: { id: string; fullName: string; role?: string | null } | null;
  notes?: string | null;
  createdAt: string;
}

export interface CustomerPaymentDto {
  id: string;
  customerId: string;
  amount: string;
  paymentMethod: CustomerPaymentMethod;
  status: CustomerPaymentStatus;
  paymentDate: string;
  receivedByUser?: { id: string; fullName: string; role?: { name: string } | null } | null;
  reversedByUser?: { id: string; fullName: string; role?: { name: string } | null } | null;
  customer?: { id: string; name: string; mobile?: string | null } | null;
  allocations?: Array<{ saleId: string; amount: string }>;
  notes?: string | null;
  linkedSaleId?: string | null;
  reversedAt?: string | null;
  reversalReason?: string | null;
  createdAt: string;
}

export interface CustomerDashboardDto {
  totalSales: string;
  totalReceived: string;
  totalOutstanding: string;
  outstandingCustomers: number;
  overdueCustomers: number;
  agingBuckets: {
    bucket0to30: number;
    bucket31to60: number;
    bucket61to90: number;
    bucket90Plus: number;
  };
  topOutstandingCustomers: Array<{
    id: string;
    customerId: string;
    currentOutstanding: string;
    lastSaleDate?: string | null;
    customer: { id: string; name: string; district?: string | null; state?: string | null };
  }>;
  latestPayments: Array<{ id: string; amount: string; paymentDate: string; customer: { id: string; name: string } }>;
  recentSettlements: Array<{ id: string; amount: string; paymentDate: string; customer: { id: string; name: string } }>;
}

export interface CustomerOutstandingDto extends CustomerSummaryDto {
  customer: CustomerDto;
}

export interface CustomerReceivableRowDto {
  customerId: string;
  customerName: string;
  customerMobile: string;
  district: string;
  state: string;
  totalBilling: number | string;
  totalReceived: number | string;
  totalOutstanding: number | string;
  availableAdvance: number | string;
  lastSaleDate?: string | null;
  status: CustomerReceivablePaymentStatus;
}

export interface CustomerReceivableListDto {
  rows: CustomerReceivableRowDto[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    totalCustomers: number;
    totalBilling: number | string;
    totalReceived: number | string;
    totalOutstanding: number | string;
  };
}

export interface CustomerStatementDto {
  customer: CustomerDto;
  summary: CustomerSummaryDto | null;
  statement: {
    openingBalance: number;
    closingBalance: number;
    totals: { debit: number; credit: number; net: number };
    dateFrom: string | null;
    dateTo: string | null;
  };
  ledger: {
    rows: CustomerLedgerDto[];
    total: number;
    page: number;
    pageSize: number;
  };
}

export const getCustomerSummary = async (customerId: string) =>
  (await apiClient.get<ApiResponse<CustomerSummaryDto | null>>(`/customer-summary/${customerId}`)).data.data;

export const getCustomerLedger = async (customerId: string, params?: {
  page?: number;
  pageSize?: number;
  entryType?: "SALE" | "PAYMENT" | "ADJUSTMENT";
  referenceType?: "SALE" | "PAYMENT" | "ADJUSTMENT";
  referenceId?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}) =>
  (await apiClient.get<ApiResponse<{ rows: CustomerLedgerDto[]; total: number; page: number; pageSize: number }>>(`/customer-ledger/${customerId}`, { params })).data.data;

export const getCustomerLedgerDetail = async (customerId: string, ledgerId: string) =>
  (await apiClient.get<ApiResponse<CustomerLedgerDto>>(`/customer-ledger/${customerId}/${ledgerId}`)).data.data;

export const createCustomerPayment = async (payload: {
  customerId: string;
  amount: number;
  paymentMethod: CustomerPaymentMethod;
  paymentDate: string;
  notes?: string;
  idempotencyKey?: string;
  cashierId?: string;
}) => (await apiClient.post<ApiResponse<CustomerPaymentDto>>("/customer-payments", payload)).data.data;

export const reverseCustomerPayment = async (payload: {
  paymentId: string;
  customerId: string;
  reason: string;
}) => (await apiClient.post<ApiResponse<{ payment: CustomerPaymentDto }>>(`/customer-payments/${payload.paymentId}/reverse`, { customerId: payload.customerId, reason: payload.reason })).data.data;

export const listCustomerPayments = async (params?: {
  customerId?: string;
  paymentMethod?: CustomerPaymentMethod;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}) =>
  (await apiClient.get<ApiResponse<{ rows: CustomerPaymentDto[]; total: number; page: number; pageSize: number }>>("/customer-payments", { params })).data.data;

export const createCustomerSale = async (payload: {
  customerId: string;
  totalAmount: number;
  receivedAmount: number;
  saleDate: string;
  paymentMethod?: CustomerPaymentMethod;
  notes?: string;
  idempotencyKey: string;
}) => (await apiClient.post<ApiResponse<{ saleLedger: CustomerLedgerDto; payment: CustomerPaymentDto | null }>>("/customer-ledger/sales", payload)).data.data;

export const createCustomerAdjustment = async (payload: {
  customerId: string;
  direction: "DEBIT" | "CREDIT";
  amount: number;
  adjustmentDate: string;
  notes?: string;
  idempotencyKey?: string;
}) => (await apiClient.post<ApiResponse<CustomerLedgerDto>>("/customer-ledger/adjustments", payload)).data.data;

export const getCustomerSyncSnapshot = async () =>
  (
    await apiClient.get<
      ApiResponse<{
        customers: Array<{ id: string; name: string; mobile?: string | null; gstin?: string | null; district?: string | null; status: "ACTIVE" | "INACTIVE" }>;
        summaries: Array<{ customerId: string; currentOutstanding: string; lastPaymentDate?: string | null; lastSaleDate?: string | null; updatedAt: string }>;
        recentPayments: Array<{ id: string; customerId: string; amount: string; paymentMethod: CustomerPaymentMethod; paymentDate: string; notes?: string | null; createdAt: string }>;
        generatedAt: string;
      }>
    >("/customer-sync")
  ).data.data;

export const getCustomerFinancialDashboard = async () =>
  (await apiClient.get<ApiResponse<CustomerDashboardDto>>("/customer-summary/dashboard")).data.data;

export const listCustomerOutstanding = async (params?: {
  page?: number;
  pageSize?: number;
  search?: string;
  state?: string;
  district?: string;
  minOutstanding?: number;
  maxOutstanding?: number;
  overdueOnly?: boolean;
  overdueDays?: number;
  salesDateFrom?: string;
  salesDateTo?: string;
  paymentStatus?: CustomerReceivablePaymentStatus;
}) =>
  (
    await apiClient.get<ApiResponse<CustomerReceivableListDto>>("/customer-summary", {
      params
    })
  ).data.data;

export const downloadCustomerOutstandingPdf = async (params?: {
  search?: string;
  state?: string;
  district?: string;
  minOutstanding?: number;
  maxOutstanding?: number;
  overdueOnly?: boolean;
  overdueDays?: number;
  salesDateFrom?: string;
  salesDateTo?: string;
  paymentStatus?: CustomerReceivablePaymentStatus;
}) => {
  const response = await apiClient.get("/customer-summary/export/pdf", {
    params,
    responseType: "blob"
  });
  const disposition = String(response.headers["content-disposition"] ?? "");
  return {
    blob: response.data as Blob,
    fileName: fileNameFromDisposition(disposition, "brickops-customer-outstanding-report.pdf")
  };
};

export const getCustomerStatement = async (
  customerId: string,
  params?: { dateFrom?: string; dateTo?: string; page?: number; pageSize?: number }
) => (await apiClient.get<ApiResponse<CustomerStatementDto>>(`/customer-statements/${customerId}`, { params })).data.data;

export const downloadCustomerStatementPdf = async (customerId: string, params?: { dateFrom?: string; dateTo?: string }) => {
  const response = await apiClient.get(`/customer-statements/${customerId}/pdf`, {
    params,
    responseType: "blob"
  });
  const disposition = String(response.headers["content-disposition"] ?? "");
  return {
    blob: response.data as Blob,
    fileName: fileNameFromDisposition(disposition, `customer-statement-${customerId}.pdf`)
  };
};
