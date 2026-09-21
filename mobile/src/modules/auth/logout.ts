import { authApi } from './api';
import { clearSessionCredentials, readSessionCredentials } from '@/core/auth/secure-session';
import { clearLastVerifiedAccess } from '@/core/auth/access-snapshot';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { queryClient } from '@/core/query/query-client';
import { unregisterBackgroundSyncTask } from '@/core/sync/background-sync';
import { unregisterExpoPushDevice } from '@/modules/notifications/push';

export async function logoutCurrentAccount(): Promise<void> {
  const credentials = await readSessionCredentials();
  if (credentials) {
    try { await unregisterExpoPushDevice(); } catch { /* push cleanup must not block logout */ }
    try { await authApi.logout(credentials.sessionId); } catch { /* local logout must still complete */ }
  }
  await unregisterBackgroundSyncTask();
  await Promise.all([clearSessionCredentials(), clearLastVerifiedAccess()]);
  queryClient.clear();
  useAppStore.getState().setActivePlantId(null);
  useAppStore.getState().setSyncSummary({ pending: 0, needsAttention: 0, syncing: false });
  useAuthAccessStore.getState().resetAccess();
}
