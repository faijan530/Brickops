import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import { DATABASE_MIGRATIONS, DATABASE_NAME, validateMigrationPlan } from './schema';

const DATABASE_KEY = 'brickops.database-key.v1';
const DATABASE_KEY_PATTERN = /^[0-9a-f]{64}$/;
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function assertValidDatabaseKey(key: string): void {
  if (!DATABASE_KEY_PATTERN.test(key)) {
    throw new Error('BrickOps encrypted database key is invalid. Refusing to replace it automatically.');
  }
}

async function getOrCreateDatabaseKey(): Promise<string> {
  const options: SecureStore.SecureStoreOptions = {
    keychainService: 'brickops.database',
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY
  };
  const existing = await SecureStore.getItemAsync(DATABASE_KEY, options);
  if (existing) {
    assertValidDatabaseKey(existing);
    return existing;
  }

  const key = toHex(Crypto.getRandomBytes(32));
  assertValidDatabaseKey(key);
  await SecureStore.setItemAsync(DATABASE_KEY, key, options);
  return key;
}

async function migrateDatabase(db: SQLite.SQLiteDatabase): Promise<void> {
  if (!validateMigrationPlan(DATABASE_MIGRATIONS)) {
    throw new Error('BrickOps mobile database migration plan is invalid.');
  }

  const current = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let currentVersion = current?.user_version ?? 0;

  for (const migration of DATABASE_MIGRATIONS) {
    if (migration.version <= currentVersion) continue;
    await db.execAsync(`BEGIN IMMEDIATE;\n${migration.sql}\nPRAGMA user_version = ${migration.version};\nCOMMIT;`);
    currentVersion = migration.version;
  }
}

async function openAndMigrate(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  const key = await getOrCreateDatabaseKey();
  await db.execAsync(`PRAGMA key = '${key}';`);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrateDatabase(db);
  return db;
}

export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = openAndMigrate().catch((error) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}
