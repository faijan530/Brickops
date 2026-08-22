import { ApiRequestError, apiRequest } from '@/core/api/client';
import { telemetry } from '@/core/telemetry/telemetry';
import { extractServerEntityId, OUTBOX_ENDPOINTS, validateQueuedPayload } from './operation-registry';
import { classifySyncFailure, nextRetryAt } from './policy';
import {
  listDueOutboxRows,
  markOutboxNeedsAttention,
  markOutboxRetry,
  markOutboxSynced,
  markOutboxSyncing,
  recoverInterruptedOutbox,
  refreshSyncSummary
} from './outbox';
import type { SyncQueueRow } from './types';

export type SyncRunResult = {
  considered: number;
  synced: number;
  deferred: number;
  needsAttention: number;
  authRequired: boolean;
};

type SyncErrorDetail = {
  kind: string;
  retryable: boolean;
  message: string;
  code?: string;
};

let activeRun: Promise<SyncRunResult> | null = null;

export function runOutboxSync(input: {
  tenantId: string;
  userId: string;
  allowedPlantIds?: string[];
  force?: boolean;
}): Promise<SyncRunResult> {
  if (activeRun) return activeRun;
  activeRun = executeSync(input).finally(() => { activeRun = null; });
  return activeRun;
}

async function executeSync(input: {
  tenantId: string;
  userId: string;
  allowedPlantIds?: string[];
  force?: boolean;
}): Promise<SyncRunResult> {
  await recoverInterruptedOutbox(input.tenantId, input.userId);
  const rows = await listDueOutboxRows(input.tenantId, input.userId, input.force ?? false, 100);
  const blockedAggregates = new Set<string>();
  let synced = 0;
  let deferred = 0;
  let needsAttention = 0;
  let authRequired = false;

  for (const row of rows) {
    if (row.aggregateKey && blockedAggregates.has(row.aggregateKey)) {
      deferred += 1;
      continue;
    }

    if (row.plantId && input.allowedPlantIds && !input.allowedPlantIds.includes(row.plantId)) {
      await markOutboxNeedsAttention({
        id: row.id,
        tenantId: input.tenantId,
        userId: input.userId,
        code: 'PLANT_ACCESS_REVOKED',
        message: 'This queued transaction belongs to a plant that is no longer available to this account.'
      });
      if (row.aggregateKey) blockedAggregates.add(row.aggregateKey);
      needsAttention += 1;
      continue;
    }

    if (!(await markOutboxSyncing(row.id, input.tenantId, input.userId))) continue;

    let payload: unknown;
    try {
      payload = JSON.parse(row.payloadJson);
    } catch {
      await markOutboxNeedsAttention({
        id: row.id,
        tenantId: input.tenantId,
        userId: input.userId,
        code: 'SYNC_PAYLOAD_CORRUPT',
        message: 'The queued transaction payload could not be read safely.'
      });
      if (row.aggregateKey) blockedAggregates.add(row.aggregateKey);
      needsAttention += 1;
      continue;
    }

    const integrity = validateQueuedPayload({ clientMutationId: row.clientMutationId, plantId: row.plantId, payload });
    if (!integrity.ok) {
      await markOutboxNeedsAttention({
        id: row.id,
        tenantId: input.tenantId,
        userId: input.userId,
        code: integrity.code,
        message: integrity.message
      });
      if (row.aggregateKey) blockedAggregates.add(row.aggregateKey);
      needsAttention += 1;
      continue;
    }

    try {
      const response = await dispatchQueuedOperation(row, integrity.payload);
      await markOutboxSynced({
        id: row.id,
        tenantId: input.tenantId,
        userId: input.userId,
        serverEntityId: extractServerEntityId(response)
      });
      synced += 1;
    } catch (error) {
      const detail: SyncErrorDetail = error instanceof ApiRequestError
        ? error.detail
        : { kind: 'UNKNOWN', retryable: false, message: error instanceof Error ? error.message : 'Unknown sync error' };
      const disposition = classifySyncFailure(detail);
      const retryCount = row.retryCount + 1;
      const code = detail.code ?? detail.kind;
      const message = detail.message || 'BrickOps could not sync this transaction.';

      if (disposition === 'AUTH_REQUIRED') {
        await markOutboxRetry({
          id: row.id,
          tenantId: input.tenantId,
          userId: input.userId,
          retryCount,
          nextRetryAt: new Date().toISOString(),
          code,
          message
        });
        authRequired = true;
        if (row.aggregateKey) blockedAggregates.add(row.aggregateKey);
        break;
      }

      if (disposition === 'RETRY') {
        await markOutboxRetry({
          id: row.id,
          tenantId: input.tenantId,
          userId: input.userId,
          retryCount,
          nextRetryAt: nextRetryAt(retryCount),
          code,
          message
        });
        if (row.aggregateKey) blockedAggregates.add(row.aggregateKey);
        deferred += 1;
        if (detail.kind === 'NETWORK') break;
        continue;
      }

      await markOutboxNeedsAttention({
        id: row.id,
        tenantId: input.tenantId,
        userId: input.userId,
        retryCount,
        code,
        message
      });
      if (row.aggregateKey) blockedAggregates.add(row.aggregateKey);
      needsAttention += 1;
    }
  }

  await refreshSyncSummary(input.tenantId, input.userId);
  telemetry.track({ name: 'mobile.sync.run', category: 'sync', outcome: authRequired ? 'failure' : 'success' });
  return { considered: rows.length, synced, deferred, needsAttention, authRequired };
}

async function dispatchQueuedOperation(row: SyncQueueRow, payload: Record<string, unknown>): Promise<unknown> {
  const endpoint = OUTBOX_ENDPOINTS[row.operation];
  return apiRequest<unknown>(endpoint, {
    method: 'POST',
    body: JSON.stringify(payload),
    idempotencyKey: row.clientMutationId,
    timeoutMs: 20_000
  });
}
