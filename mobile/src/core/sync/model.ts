export const SYNC_STATUSES = ['PENDING', 'SYNCING', 'SYNCED', 'NEEDS_ATTENTION'] as const;
export type SyncStatus = (typeof SYNC_STATUSES)[number];

export type SyncQueueRecord = {
  id: string;
  clientMutationId: string;
  operationType: string;
  aggregateKey: string | null;
  tenantBinding: string;
  userBinding: string;
  plantId: string | null;
  payloadJson: string;
  status: SyncStatus;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
  lastAttemptAt: string | null;
  nextRetryAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  serverEntityId: string | null;
  baseServerVersion: string | null;
};

export function canTransitionSyncStatus(from: SyncStatus, to: SyncStatus): boolean {
  if (from === to) return true;
  const allowed: Record<SyncStatus, readonly SyncStatus[]> = {
    PENDING: ['SYNCING', 'NEEDS_ATTENTION'],
    SYNCING: ['PENDING', 'SYNCED', 'NEEDS_ATTENTION'],
    SYNCED: [],
    NEEDS_ATTENTION: ['PENDING']
  };
  return allowed[from].includes(to);
}
