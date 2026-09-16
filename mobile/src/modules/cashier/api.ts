import { apiRequest } from '@/core/api/client';
import {
  fundingDisplayTransactionType,
  type CashierFundingSourceType,
} from './funding';

export type Cashier = {
  id: string;
  plantId: string;
  userId: string;
  openingBalance: string;
  isActive: boolean;
  user: { id: string; fullName: string; mobile: string };
  plant: { id: string; name: string };
  totalCredit: string;
  totalFundsAdded?: string;
  totalDebit: string;
  currentBalance: string;
};

export type CashierSummary = {
  openingBalance: string;
  totalCredit: string;
  totalFundsAdded?: string;
  totalDebit: string;
  currentBalance: string;
};

export type CashierLedger = {
  id: string;
  transactionType: string;
  rawTransactionType?: string;
  referenceType: string;
  referenceId?: string | null;
  fundingSourceType?: string;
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

export type AddCashierFundsPayload = {
  sourceType: CashierFundingSourceType;
  sourceName: string;
  amount: number;
  transactionDate: string;
  referenceNumber?: string;
  remarks?: string;
  idempotencyKey: string;
};

export type CashierFundingResult = {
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

  ledger: async (id: string, params?: CashierLedgerQuery) => {
    const response = await apiRequest<{ rows: CashierLedger[]; total: number; page: number; pageSize: number }>(
      `/cashiers/${id}/ledger${qs({ page: 1, pageSize: 100, ...params })}`
    );

    // The backend correctly stores classified funding as MANUAL_CREDIT. The mobile
    // presentation adapter gives those rows source-specific labels so they are never
    // mistaken for received cash handovers, while preserving the raw type for debugging.
    return {
      ...response,
      rows: response.rows.map((row) => ({
        ...row,
        rawTransactionType: row.transactionType,
        transactionType: fundingDisplayTransactionType(row),
      })),
    };
  },

  users: (plantId?: string) =>
    apiRequest<EligibleUser[]>(`/cashiers/users${qs({ plantId })}`),

  create: (p: { userId: string; plantId: string; openingBalance: number; isActive?: boolean }) =>
    apiRequest<Cashier>('/cashiers', { method: 'POST', body: JSON.stringify(p) }),

  update: (id: string, isActive: boolean) =>
    apiRequest<Cashier>(`/cashiers/${id}`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),

  addFunds: (id: string, p: AddCashierFundsPayload) =>
    apiRequest<CashierFundingResult>(`/cashiers/${id}/funds`, {
      method: 'POST',
      body: JSON.stringify(p),
      idempotencyKey: p.idempotencyKey,
    }),

  handover: (p: { cashierId: string; amount: number; receivedByUserId: string; handoverDate: string; remarks?: string }) =>
    apiRequest('/cashiers/handovers', { method: 'POST', body: JSON.stringify(p) }),
};
