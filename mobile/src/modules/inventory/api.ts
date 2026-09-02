import { apiRequest } from '@/core/api/client';

export type PaymentMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';
export type PaymentStatus = 'PAID' | 'PARTIAL' | 'DUE';

export interface MaterialUnit {
  id: string;
  name: string;
  code: string;
}

export interface InventoryMaterial {
  id: string;
  name: string;
  code?: string;
  category?: string;
  unit?: MaterialUnit;
}

export interface Stock {
  id: string;
  plantId: string;
  materialId: string;
  currentQuantity: string;
  lowStockThreshold: string;
  unitRate?: string | null;
  severity?: 'HEALTHY' | 'LOW' | 'CRITICAL' | 'OUT_OF_STOCK' | string | null;
  material?: InventoryMaterial;
  unit?: MaterialUnit;
  plant?: { id: string; name: string };
}

export interface Purchase {
  id: string;
  plantId: string;
  materialId: string;
  vendorId: string;
  quantity: string;
  rate?: string;
  transportCost?: string;
  totalAmount: string;
  paymentStatus: PaymentStatus;
  paidAmount: string;
  dueAmount: string;
  purchaseDate: string;
  paymentMethod?: PaymentMethod | null;
  paymentDate?: string | null;
  paymentNotes?: string | null;
  invoiceNumber?: string | null;
  notes?: string | null;
  material?: InventoryMaterial;
  vendor?: { id: string; name: string };
  cashier?: { id: string; name?: string; user?: { id: string; fullName: string } | null } | null;
  createdByUser?: { id: string; fullName: string } | null;
}

export interface PurchasePayload {
  plantId: string;
  vendorId: string;
  materialId: string;
  quantity: number;
  rate: number;
  transportCost?: number;
  paymentStatus: PaymentStatus;
  paidAmount?: number;
  paymentMethod?: PaymentMethod;
  paymentDate?: string;
  paymentNotes?: string;
  invoiceNumber?: string;
  purchaseDate: string;
  notes?: string;
  idempotencyKey: string;
  cashierId?: string;
  useAdvance?: boolean;
  advanceApplyAmount?: number;
}

export interface MaterialLedgerEntry {
  id: string;
  plantId: string;
  materialId: string;
  ledgerType:
    | 'PURCHASE_IN'
    | 'PRODUCTION_CONSUMPTION'
    | 'DAMAGE_SCRAP'
    | 'ADJUSTMENT_IN'
    | 'ADJUSTMENT_OUT'
    | 'TRANSFER_IN'
    | 'TRANSFER_OUT'
    | 'ADJUSTMENT'
    | string;
  referenceType?: 'PURCHASE' | 'ADJUSTMENT' | 'PRODUCTION' | 'PAYMENT' | string;
  referenceId?: string | null;
  quantity: string;
  balanceAfter: string;
  notes?: string | null;
  createdAt: string;
  material?: InventoryMaterial;
  plant?: { id: string; name: string };
  createdByUser?: { id: string; fullName: string };
}

export interface VendorOption {
  id: string;
  name: string;
  phone?: string;
}

export interface CashierOption {
  id: string;
  plantId: string;
  isActive: boolean;
  user: { id?: string; fullName: string; mobile?: string; phone?: string };
  currentBalance: string;
}

export interface AdjustmentPayload {
  plantId: string;
  materialId: string;
  adjustmentType: 'INCREMENT' | 'DECREMENT';
  quantity: number;
  reason: string;
  notes?: string;
  idempotencyKey: string;
}

function q(p: Record<string, string | number | boolean | undefined>) {
  const s = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') s.set(k, String(v));
  });
  return s.toString() ? `?${s}` : '';
}

export const inventoryApi = {
  stocks: (plantId?: string) =>
    apiRequest<Stock[]>(`/material-stock${q({ plantId })}`),
  summary: (plantId?: string) =>
    apiRequest<any>(`/material-stock/summary${q({ plantId })}`),
  purchases: (plantId?: string) =>
    apiRequest<Purchase[]>(`/material-purchases${q({ plantId, page: 1, pageSize: 100 })}`),
  createPurchase: (p: PurchasePayload) =>
    apiRequest<any>('/material-purchases', {
      method: 'POST',
      body: JSON.stringify(p),
    }),
  ledger: (plantId?: string, materialId?: string) =>
    apiRequest<MaterialLedgerEntry[]>(`/material-ledger${q({ plantId, materialId, page: 1, pageSize: 100 })}`),
  lowStock: (plantId?: string) =>
    apiRequest<Stock[]>(`/low-stock-alerts${q({ plantId })}`),
  vendors: () =>
    apiRequest<VendorOption[]>('/vendors'),
  cashiers: (plantId?: string) =>
    apiRequest<CashierOption[]>(`/cashiers${q({ plantId })}`),
  deletePurchase: (id: string, reason: string) =>
    apiRequest<any>(`/material-purchases/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason }),
    }),
  adjust: (p: AdjustmentPayload) =>
    apiRequest<any>('/material-adjustments', {
      method: 'POST',
      body: JSON.stringify(p),
    }),
};
