import * as SecureStore from 'expo-secure-store';
import type { LastVerifiedAccess } from './access-model';

export type { LastVerifiedAccess } from './access-model';
export {
  createLastVerifiedAccess,
  isOfflineAccessValid,
  OFFLINE_ACCESS_WINDOW_MS
} from './access-model';

const ACCESS_SNAPSHOT_KEY = 'brickops.access-snapshot.v1';

const secureOptions: SecureStore.SecureStoreOptions = {
  keychainService: 'brickops.access-snapshot',
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY
};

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
