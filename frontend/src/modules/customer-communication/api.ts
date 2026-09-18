import { apiClient } from "@/services/api/client";
import type { ApiResponse } from "@/types/api";

export type CustomerShareType = "INVOICE" | "STATEMENT" | "PAYMENT_RECEIPT" | "OUTSTANDING_REMINDER" | "ORDER" | "CHALLAN";

export interface ReminderPreviewDto {
  customerId: string;
  customerName: string;
  businessName: string;
  outstanding: string;
  mobile?: string | null;
  whatsappMobile?: string | null;
  message: string;
}

export interface PaymentReceiptDto {
  receiptNumber: string;
  businessName: string;
  payment: {
    id: string;
    customerId: string;
    amount: string;
    paymentMethod: string;
    paymentDate: string;
    status: "ACTIVE" | "REVERSED";
    notes?: string | null;
    customer: { id: string; name: string; mobile?: string | null };
    receivedBy?: string | null;
  };
  remainingOutstanding: string;
  availableAdvance: string;
}

export const customerCommunicationApi = {
  tenant: async () => (await apiClient.get<ApiResponse<{ businessName: string }>>("/tenants/me")).data.data,
  reminderPreview: async (customerId: string) =>
    (await apiClient.post<ApiResponse<ReminderPreviewDto>>("/customer-communications/reminder-preview", { customerId })).data.data,
  recordShareStarted: async (type: CustomerShareType, entityId: string) =>
    (await apiClient.post<ApiResponse<{ eventName: string; deliveryStatus: string }>>("/customer-communications/share-started", { type, entityId })).data.data,
  paymentReceipt: async (paymentId: string) =>
    (await apiClient.get<ApiResponse<PaymentReceiptDto>>(`/customer-payments/${paymentId}/receipt`)).data.data,
  saleStatus: async (saleId: string) =>
    (await apiClient.get<ApiResponse<{ salesStatus?: string }>>(`/sales/${saleId}`)).data.data,
  invoicePdf: async (saleId: string) => (await apiClient.get(`/invoices/${saleId}/pdf`, { responseType: "blob" })).data as Blob,
  statementPdf: async (customerId: string) => (await apiClient.get(`/customer-statements/${customerId}/pdf`, { responseType: "blob" })).data as Blob,
  paymentReceiptPdf: async (paymentId: string) => (await apiClient.get(`/customer-payments/${paymentId}/receipt/pdf`, { responseType: "blob" })).data as Blob
};
