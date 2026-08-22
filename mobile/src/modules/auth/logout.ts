import { authApi } from './api';
import { clearSessionCredentials, readSessionCredentials } from '@/core/auth/secure-session';
import { clearLastVerifiedAccess } from '@/core/auth/access-snapshot';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { queryClient } from '@/core/query/query-client';

export async function logoutCurrentAccount(): Promise<void> {
  const credentials = await readSessionCredentials();
  if (credentials) {
    try { await authApi.logout(credentials.sessionId); } catch { /* local logout must still complete */ }
  }
  await Promise.all([clearSessionCredentials(), clearLastVerifiedAccess()]);
  queryClient.clear();
  useAppStore.getState().setActivePlantId(null);
  useAuthAccessStore.getState().resetAccess();
}
