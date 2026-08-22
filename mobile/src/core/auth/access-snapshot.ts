import * as SecureStore from 'expo-secure-store';
import type { UserSummary } from '@/modules/auth/types';

const ACCESS_SNAPSHOT_KEY = 'brickops.access-snapshot.v1';
export const OFFLINE_ACCESS_WINDOW_MS = 24 * 60 * 60 * 1000;

export type LastVerifiedAccess = {
  user: UserSummary;
  tenantId: string;
  allowedPlantIds: string[];
  subscriptionStatus: 'TRIAL' | 'ACTIVE' | 'GRACE';
  verifiedAt: string;
  offlineUntil: string;
};

const secureOptions: SecureStore.SecureStoreOptions = {
  keychainService: 'brickops.access-snapshot',
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY
};

export function isOfflineAccessValid(snapshot: LastVerifiedAccess | null, now = Date.now()): snapshot is LastVerifiedAccess {
  if (!snapshot) return false;
  const until = Date.parse(snapshot.offlineUntil);
  return Number.isFinite(until) && until >= now && snapshot.allowedPlantIds.length > 0;
}

export function createLastVerifiedAccess(input: Omit<LastVerifiedAccess, 'verifiedAt' | 'offlineUntil'>, now = Date.now()): LastVerifiedAccess {
  return {
    ...input,
    verifiedAt: new Date(now).toISOString(),
    offlineUntil: new Date(now + OFFLINE_ACCESS_WINDOW_MS).toISOString()
  };
}

export async function readLastVerifiedAccess(): Promise<LastVerifiedAccess | null> {
  const raw = await SecureStore.getItemAsync(ACCESS_SNAPSHOT_KEY, secureOptions);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as LastVerifiedAccess;
    return value?.tenantId && value?.user?.id && Array.isArray(value.allowedPlantIds) ? value : null;
  } catch {
    return null;
  }
}

export async function writeLastVerifiedAccess(snapshot: LastVerifiedAccess): Promise<void> {
  await SecureStore.setItemAsync(ACCESS_SNAPSHOT_KEY, JSON.stringify(snapshot), secureOptions);
}

export async function clearLastVerifiedAccess(): Promise<void> {
  await SecureStore.deleteItemAsync(ACCESS_SNAPSHOT_KEY, secureOptions);
}
