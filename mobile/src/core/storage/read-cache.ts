import { getDatabase } from './database';

export type CachedRead<T> = { data: T; updatedAt: string };

export async function writeReadCache<T>(input: {
  key: string; tenantId: string; userId: string; plantId?: string | null; data: T; expiresAt?: string | null;
}): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO read_cache(cache_key, tenant_binding, user_binding, plant_id, payload_json, updated_at, expires_at)
     VALUES(?,?,?,?,?,?,?)
     ON CONFLICT(cache_key) DO UPDATE SET tenant_binding=excluded.tenant_binding, user_binding=excluded.user_binding,
       plant_id=excluded.plant_id, payload_json=excluded.payload_json, updated_at=excluded.updated_at, expires_at=excluded.expires_at`,
    input.key, input.tenantId, input.userId, input.plantId ?? null, JSON.stringify(input.data), new Date().toISOString(), input.expiresAt ?? null
  );
}

export async function readReadCache<T>(key: string, tenantId: string, userId: string): Promise<CachedRead<T> | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ payload_json: string; updated_at: string; expires_at: string | null }>(
    'SELECT payload_json, updated_at, expires_at FROM read_cache WHERE cache_key=? AND tenant_binding=? AND user_binding=?',
    key, tenantId, userId
  );
  if (!row) return null;
  if (row.expires_at && Date.parse(row.expires_at) < Date.now()) return null;
  try { return { data: JSON.parse(row.payload_json) as T, updatedAt: row.updated_at }; } catch { return null; }
}
