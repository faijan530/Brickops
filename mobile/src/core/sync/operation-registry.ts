import type { OutboxOperation } from './types';

export const OUTBOX_ENDPOINTS: Record<OutboxOperation, string> = {
  PRODUCTION_CREATE: '/productions',
  MATERIAL_PURCHASE_CREATE: '/material-purchases',
  SALE_CREATE: '/sales',
  EXPENSE_CREATE: '/expenses',
  CUSTOMER_PAYMENT_CREATE: '/customer-payments',
  VENDOR_PAYMENT_CREATE: '/vendor-payments',
  LABOUR_WORK_CREATE: '/labour/work',
  LABOUR_PAYMENT_CREATE: '/labour/payments',
  MATERIAL_ADJUSTMENT_CREATE: '/material-adjustments'
};

export function validateQueuedPayload(input: {
  clientMutationId: string;
  plantId: string | null;
  payload: unknown;
}): { ok: true; payload: Record<string, unknown> } | { ok: false; code: string; message: string } {
  if (!input.payload || typeof input.payload !== 'object' || Array.isArray(input.payload)) {
    return { ok: false, code: 'SYNC_PAYLOAD_INVALID', message: 'Queued payload is not a valid object.' };
  }
  const payload = input.payload as Record<string, unknown>;
  if (payload.idempotencyKey !== input.clientMutationId) {
    return { ok: false, code: 'SYNC_IDEMPOTENCY_MISMATCH', message: 'Queued mutation identity does not match its immutable payload.' };
  }
  if (input.plantId && typeof payload.plantId === 'string' && payload.plantId !== input.plantId) {
    return { ok: false, code: 'SYNC_PLANT_MISMATCH', message: 'Queued plant does not match the original immutable payload.' };
  }
  return { ok: true, payload };
}

export function extractServerEntityId(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id === 'string') return row.id;
  for (const key of ['production', 'purchase', 'sale', 'expense', 'payment', 'entry', 'adjustment']) {
    const nested = row[key];
    if (!nested || typeof nested !== 'object') continue;
    const nestedId = (nested as { id?: unknown }).id;
    if (typeof nestedId === 'string') return nestedId;
  }
  return null;
}
