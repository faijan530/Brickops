import * as Crypto from 'expo-crypto';
import { getDatabase } from '@/core/storage/database';
import { useAppStore } from '@/core/state/app-store';
import type { OutboxOperation, OutboxQueueItem, SyncQueueRow } from './types';

export type { OutboxOperation, OutboxQueueItem } from './types';

export async function enqueueOutbox(input: {
  clientMutationId: string;
  operation: OutboxOperation;
  tenantId: string;
  userId: string;
  plantId?: string | null;
  payload: unknown;
  aggregateKey?: string | null;
  baseServerVersion?: string | null;
}): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT OR IGNORE INTO sync_queue(
      id, client_mutation_id, operation_type, aggregate_key, tenant_binding, user_binding, plant_id,
      payload_json, status, retry_count, created_at, updated_at, base_server_version
    ) VALUES(?,?,?,?,?,?,?,?, 'PENDING',0,?,?,?)`,
    Crypto.randomUUID(), input.clientMutationId, input.operation, input.aggregateKey ?? null,
    input.tenantId, input.userId, input.plantId ?? null, JSON.stringify(input.payload), now, now,
    input.baseServerVersion ?? null
  );
  await refreshSyncSummary(input.tenantId, input.userId);
}

export async function recoverInterruptedOutbox(tenantId: string, userId: string, staleAfterMs = 120_000): Promise<number> {
  const db = await getDatabase();
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const staleBefore = new Date(nowMs - staleAfterMs).toISOString();
  const result = await db.runAsync(
    `UPDATE sync_queue SET status='PENDING', updated_at=?, next_retry_at=NULL,
      last_error_code='SYNC_INTERRUPTED', last_error_message='Previous sync was interrupted and will be retried safely.'
     WHERE tenant_binding=? AND user_binding=? AND status='SYNCING'
       AND (last_attempt_at IS NULL OR last_attempt_at <= ?)`,
    now, tenantId, userId, staleBefore
  );
  await refreshSyncSummary(tenantId, userId);
  return Number(result.changes ?? 0);
}

export async function listDueOutboxRows(tenantId: string, userId: string, force = false, limit = 100): Promise<SyncQueueRow[]> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const rows = await db.getAllAsync<any>(
    `SELECT id, client_mutation_id, operation_type, aggregate_key, tenant_binding, user_binding, plant_id,
            payload_json, status, retry_count, created_at, updated_at, last_attempt_at, next_retry_at,
            last_error_code, last_error_message, server_entity_id, base_server_version
       FROM sync_queue
      WHERE tenant_binding=? AND user_binding=? AND status='PENDING'
        ${force ? '' : 'AND (next_retry_at IS NULL OR next_retry_at <= ?)'}
      ORDER BY created_at ASC, id ASC
      LIMIT ?`,
    ...(force ? [tenantId, userId, limit] : [tenantId, userId, now, limit])
  );
  return rows.map(mapQueueRow);
}

export async function listVisibleOutboxItems(tenantId: string, userId: string, limit = 100): Promise<OutboxQueueItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<any>(
    `SELECT id, client_mutation_id, operation_type, aggregate_key, tenant_binding, user_binding, plant_id,
            payload_json, status, retry_count, created_at, updated_at, last_attempt_at, next_retry_at,
            last_error_code, last_error_message, server_entity_id, base_server_version
       FROM sync_queue
      WHERE tenant_binding=? AND user_binding=?
        AND (status!='SYNCED' OR updated_at >= datetime('now','-1 day'))
      ORDER BY CASE status WHEN 'NEEDS_ATTENTION' THEN 0 WHEN 'SYNCING' THEN 1 WHEN 'PENDING' THEN 2 ELSE 3 END,
               created_at ASC
      LIMIT ?`,
    tenantId, userId, limit
  );
  return rows.map(mapQueueRow).map(({ tenantId: _tenantId, userId: _userId, payloadJson: _payloadJson, baseServerVersion: _base, ...item }) => item);
}

export async function markOutboxSyncing(id: string, tenantId: string, userId: string): Promise<boolean> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const result = await db.runAsync(
    `UPDATE sync_queue SET status='SYNCING', updated_at=?, last_attempt_at=?
      WHERE id=? AND tenant_binding=? AND user_binding=? AND status='PENDING'`,
    now, now, id, tenantId, userId
  );
  return Number(result.changes ?? 0) === 1;
}

export async function markOutboxSynced(input: { id: string; tenantId: string; userId: string; serverEntityId?: string | null }): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE sync_queue SET status='SYNCED', updated_at=?, next_retry_at=NULL, last_error_code=NULL,
      last_error_message=NULL, server_entity_id=COALESCE(?,server_entity_id)
      WHERE id=? AND tenant_binding=? AND user_binding=?`,
    now, input.serverEntityId ?? null, input.id, input.tenantId, input.userId
  );
}

export async function markOutboxRetry(input: {
  id: string; tenantId: string; userId: string; retryCount: number; nextRetryAt: string; code?: string | null; message: string;
}): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE sync_queue SET status='PENDING', retry_count=?, updated_at=?, next_retry_at=?,
      last_error_code=?, last_error_message=?
      WHERE id=? AND tenant_binding=? AND user_binding=?`,
    input.retryCount, now, input.nextRetryAt, input.code ?? null, input.message,
    input.id, input.tenantId, input.userId
  );
}

export async function markOutboxNeedsAttention(input: {
  id: string; tenantId: string; userId: string; retryCount?: number; code?: string | null; message: string;
}): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE sync_queue SET status='NEEDS_ATTENTION', retry_count=COALESCE(?,retry_count), updated_at=?, next_retry_at=NULL,
      last_error_code=?, last_error_message=?
      WHERE id=? AND tenant_binding=? AND user_binding=?`,
    input.retryCount ?? null, now, input.code ?? null, input.message,
    input.id, input.tenantId, input.userId
  );
}

export async function retryNeedsAttentionItem(id: string, tenantId: string, userId: string): Promise<boolean> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const result = await db.runAsync(
    `UPDATE sync_queue SET status='PENDING', updated_at=?, next_retry_at=NULL,
      last_error_code=NULL, last_error_message=NULL
      WHERE id=? AND tenant_binding=? AND user_binding=? AND status='NEEDS_ATTENTION'`,
    now, id, tenantId, userId
  );
  await refreshSyncSummary(tenantId, userId);
  return Number(result.changes ?? 0) === 1;
}

export async function pruneSyncedOutbox(tenantId: string, userId: string, retentionDays = 30): Promise<number> {
  const db = await getDatabase();
  const cutoff = new Date(Date.now() - retentionDays * 86_400_000).toISOString();
  const result = await db.runAsync(
    `DELETE FROM sync_queue WHERE tenant_binding=? AND user_binding=? AND status='SYNCED' AND updated_at < ?`,
    tenantId, userId, cutoff
  );
  return Number(result.changes ?? 0);
}

export async function refreshSyncSummary(tenantId: string, userId: string): Promise<void> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ status: string; count: number }>(
    `SELECT status,COUNT(*) as count FROM sync_queue
      WHERE tenant_binding=? AND user_binding=? AND status IN ('PENDING','SYNCING','NEEDS_ATTENTION')
      GROUP BY status`,
    tenantId, userId
  );
  let pending = 0;
  let needsAttention = 0;
  let syncing = false;
  for (const row of rows) {
    if (row.status === 'PENDING') pending += Number(row.count);
    if (row.status === 'NEEDS_ATTENTION') needsAttention += Number(row.count);
    if (row.status === 'SYNCING') syncing = Number(row.count) > 0;
  }
  useAppStore.getState().setSyncSummary({ pending, needsAttention, syncing });
}

function mapQueueRow(row: any): SyncQueueRow {
  return {
    id: String(row.id),
    clientMutationId: String(row.client_mutation_id),
    operation: row.operation_type as OutboxOperation,
    aggregateKey: row.aggregate_key ?? null,
    tenantId: String(row.tenant_binding),
    userId: String(row.user_binding),
    plantId: row.plant_id ?? null,
    payloadJson: String(row.payload_json),
    status: row.status,
    retryCount: Number(row.retry_count ?? 0),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    lastAttemptAt: row.last_attempt_at ?? null,
    nextRetryAt: row.next_retry_at ?? null,
    lastErrorCode: row.last_error_code ?? null,
    lastErrorMessage: row.last_error_message ?? null,
    serverEntityId: row.server_entity_id ?? null,
    baseServerVersion: row.base_server_version ?? null
  };
}
