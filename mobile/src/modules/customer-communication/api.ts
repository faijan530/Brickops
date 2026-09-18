import { apiRequest } from '@/core/api/client';

export type CustomerShareType =
  | 'INVOICE'
  | 'STATEMENT'
  | 'PAYMENT_RECEIPT'
  | 'OUTSTANDING_REMINDER'
  | 'ORDER'
  | 'CHALLAN';

export type ReminderPreview = {
  customerId: string;
  customerName: string;
  businessName: string;
  outstanding: string;
  mobile?: string | null;
  whatsappMobile?: string | null;
  message: string;
};

export type PaymentReceipt = {
  receiptNumber: string;
  businessName: string;
  payment: {
    id: string;
    customerId: string;
    amount: string;
    paymentMethod: string;
    paymentDate: string;
    status: 'ACTIVE' | 'REVERSED';
    notes?: string | null;
    customer: { id: string; name: string; mobile?: string | null };
    receivedBy?: string | null;
  };
  remainingOutstanding: string;
  availableAdvance: string;
};

export const customerCommunicationApi = {
  tenant: () => apiRequest<{ businessName: string }>('/tenants/me'),
  reminderPreview: (customerId: string) =>
    apiRequest<ReminderPreview>('/customer-communications/reminder-preview', {
      method: 'POST',
      body: JSON.stringify({ customerId }),
    }),
  recordShareStarted: (type: CustomerShareType, entityId: string) =>
    apiRequest<{ eventName: string; deliveryStatus: string }>('/customer-communications/share-started', {
      method: 'POST',
      body: JSON.stringify({ type, entityId }),
    }),
  paymentReceipt: (paymentId: string) =>
    apiRequest<PaymentReceipt>(`/customer-payments/${paymentId}/receipt`),
};
