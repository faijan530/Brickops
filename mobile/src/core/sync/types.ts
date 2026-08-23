export const OUTBOX_OPERATIONS = [
  'PRODUCTION_CREATE',
  'MATERIAL_PURCHASE_CREATE',
  'SALE_CREATE',
  'EXPENSE_CREATE',
  'CUSTOMER_PAYMENT_CREATE',
  'VENDOR_PAYMENT_CREATE',
  'LABOUR_WORK_CREATE',
  'LABOUR_PAYMENT_CREATE',
  'MATERIAL_ADJUSTMENT_CREATE'
] as const;

export type OutboxOperation = (typeof OUTBOX_OPERATIONS)[number];
export type OutboxStatus = 'PENDING' | 'SYNCING' | 'SYNCED' | 'NEEDS_ATTENTION';

export type OutboxQueueItem = {
  id: string;
  clientMutationId: string;
  operation: OutboxOperation;
  aggregateKey: string | null;
  plantId: string | null;
  status: OutboxStatus;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
  lastAttemptAt: string | null;
  nextRetryAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  serverEntityId: string | null;
};

export type SyncQueueRow = OutboxQueueItem & {
  tenantId: string;
  userId: string;
  payloadJson: string;
  baseServerVersion: string | null;
};
