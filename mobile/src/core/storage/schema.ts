export const DATABASE_NAME = 'brickops-mobile.db';

export type DatabaseMigration = { version: number; sql: string };

export const DATABASE_MIGRATIONS: readonly DatabaseMigration[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS form_drafts (
        id TEXT PRIMARY KEY NOT NULL, tenant_binding TEXT NOT NULL, user_binding TEXT NOT NULL, plant_id TEXT,
        draft_type TEXT NOT NULL, payload_json TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, expires_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_form_drafts_owner ON form_drafts(tenant_binding, user_binding, draft_type, updated_at DESC);
      CREATE TABLE IF NOT EXISTS sync_queue (
        id TEXT PRIMARY KEY NOT NULL, client_mutation_id TEXT NOT NULL UNIQUE, operation_type TEXT NOT NULL, aggregate_key TEXT,
        tenant_binding TEXT NOT NULL, user_binding TEXT NOT NULL, plant_id TEXT, payload_json TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('PENDING','SYNCING','SYNCED','NEEDS_ATTENTION')), retry_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, last_attempt_at TEXT, next_retry_at TEXT, last_error_code TEXT,
        last_error_message TEXT, server_entity_id TEXT, base_server_version TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_sync_queue_owner_status ON sync_queue(tenant_binding, user_binding, status, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_sync_queue_aggregate ON sync_queue(tenant_binding, aggregate_key, created_at ASC);
    `
  },
  {
    version: 2,
    sql: `
      CREATE TABLE IF NOT EXISTS read_cache (
        cache_key TEXT PRIMARY KEY NOT NULL,
        tenant_binding TEXT NOT NULL,
        user_binding TEXT NOT NULL,
        plant_id TEXT,
        payload_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        expires_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_read_cache_owner ON read_cache(tenant_binding, user_binding, updated_at DESC);
    `
  }
] as const;

export const DATABASE_SCHEMA_VERSION = DATABASE_MIGRATIONS.at(-1)?.version ?? 0;
export function validateMigrationPlan(migrations: readonly DatabaseMigration[]): boolean {
  return migrations.every((migration, index) => migration.version === index + 1 && migration.sql.trim().length > 0);
}
