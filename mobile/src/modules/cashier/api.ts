import { apiRequest } from '@/core/api/client';

export type Cashier = {
  id: string;
  plantId: string;
  userId: string;
  openingBalance: string;
  isActive: boolean;
  user: { id: string; fullName: string; mobile: string };
  plant: { id: string; name: string };
  totalCredit: string;
  totalDebit: string;
  currentBalance: string;
};

export type CashierSummary = {
  openingBalance: string;
  totalCredit: string;
  totalDebit: string;
  currentBalance: string;
};

export type CashierLedger = {
  id: string;
  transactionType: string;
  referenceType: string;
  referenceId?: string | null;
  creditAmount: string;
  debitAmount: string;
  transactionDate: string;
  status: 'ACTIVE' | 'REVERSED';
  remarks?: string | null;
  runningBalance: string;
  createdByUser: { fullName: string };
};

export type EligibleUser = {
  id: string;
  fullName: string;
  mobile: string;
  roleName: string;
  plants: string[];
};

export type CashierLedgerQuery = {
  transactionType?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

function qs(p: Record<string, string | number | boolean | undefined>) {
  const s = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => {
    if (v !== undefined && v !== '') s.set(k, String(v));
  });
  return s.toString() ? `?${s}` : '';
}

export const cashierApi = {
  list: (plantId?: string) =>
    apiRequest<Cashier[]>(`/cashiers${qs({ plantId })}`),

  summary: (id: string) =>
    apiRequest<CashierSummary>(`/cashiers/${id}/summary`),

  ledger: (id: string, params?: CashierLedgerQuery) =>
    apiRequest<{ rows: CashierLedger[]; total: number; page: number; pageSize: number }>(
      `/cashiers/${id}/ledger${qs({ page: 1, pageSize: 100, ...params })}`
    ),

  users: (plantId?: string) =>
    apiRequest<EligibleUser[]>(`/cashiers/users${qs({ plantId })}`),

  create: (p: { userId: string; plantId: string; openingBalance: number; isActive?: boolean }) =>
    apiRequest<Cashier>('/cashiers', { method: 'POST', body: JSON.stringify(p) }),

  update: (id: string, isActive: boolean) =>
    apiRequest<Cashier>(`/cashiers/${id}`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),

  handover: (p: { cashierId: string; amount: number; receivedByUserId: string; handoverDate: string; remarks?: string }) =>
    apiRequest('/cashiers/handovers', { method: 'POST', body: JSON.stringify(p) }),
};
