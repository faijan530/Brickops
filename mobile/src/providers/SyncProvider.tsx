import { type PropsWithChildren, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { clearLastVerifiedAccess, readLastVerifiedAccess } from '@/core/auth/access-snapshot';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { getConnectivitySnapshot, isProbablyOnline, useConnectivity } from '@/core/connectivity/network';
import { queryClient } from '@/core/query/query-client';
import { useAppStore } from '@/core/state/app-store';
import { telemetry } from '@/core/telemetry/telemetry';
import { registerBackgroundSyncTask } from '@/core/sync/background-sync';
import { runOutboxSync } from '@/core/sync/engine';
import { refreshOfflineProfile } from '@/core/sync/offline-profile';
import { pruneSyncedOutbox, recoverInterruptedOutbox, refreshSyncSummary } from '@/core/sync/outbox';
import { resolvePostAuth } from '@/modules/auth/post-auth';

const REVERIFY_AFTER_MS = 10 * 60_000;
const PROFILE_REFRESH_AFTER_MS = 10 * 60_000;

export function SyncProvider({ children }: PropsWithChildren) {
  const connectivity = useConnectivity();
  const mode = useAuthAccessStore((state) => state.mode);
  const user = useAuthAccessStore((state) => state.user);
  const verifiedAt = useAuthAccessStore((state) => state.verifiedAt);
  const runningRef = useRef(false);
  const lastOnlineRef = useRef(isProbablyOnline(connectivity));
  const lastProfileRef = useRef<Record<string, number>>({});

  const syncSafely = async (revalidate: boolean) => {
    const currentUser = useAuthAccessStore.getState().user;
    if (!currentUser || runningRef.current) return;
    runningRef.current = true;
    try {
      if (revalidate || useAuthAccessStore.getState().mode === 'OFFLINE_LAST_VERIFIED') {
        const destination = await resolvePostAuth(currentUser);
        if (destination !== '/(tabs)') {
          router.replace(destination);
          return;
        }
      }

      if (useAuthAccessStore.getState().mode !== 'OPERATIONAL') return;
      const snapshot = await readLastVerifiedAccess();
      if (!snapshot || snapshot.user.id !== currentUser.id || snapshot.tenantId !== currentUser.tenantId) return;

      const result = await runOutboxSync({
        tenantId: currentUser.tenantId,
        userId: currentUser.id,
        allowedPlantIds: snapshot.allowedPlantIds
      });
      if (result.authRequired) {
        await clearLastVerifiedAccess();
        useAuthAccessStore.getState().resetAccess();
        router.replace('/login');
        return;
      }
      if (result.synced > 0) await queryClient.invalidateQueries();

      const activePlant = useAppStore.getState().activePlantId;
      const profilePlant = activePlant && snapshot.allowedPlantIds.includes(activePlant) ? activePlant : snapshot.allowedPlantIds[0];
      if (profilePlant) {
        const profileKey = `${currentUser.tenantId}:${currentUser.id}:${profilePlant}`;
        const lastProfileAt = lastProfileRef.current[profileKey] ?? 0;
        if (Date.now() - lastProfileAt >= PROFILE_REFRESH_AFTER_MS) {
          try {
            await refreshOfflineProfile({ tenantId: currentUser.tenantId, userId: currentUser.id, plantId: profilePlant });
            lastProfileRef.current[profileKey] = Date.now();
          } catch (error) {
            telemetry.captureError(error, 'sync.offline_profile');
          }
        }
      }
    } catch (error) {
      telemetry.captureError(error, 'sync.foreground');
    } finally {
      runningRef.current = false;
    }
  };

  useEffect(() => {
    if (!user) return;
    void (async () => {
      await recoverInterruptedOutbox(user.tenantId, user.id);
      await refreshSyncSummary(user.tenantId, user.id);
      await pruneSyncedOutbox(user.tenantId, user.id);
      try { await registerBackgroundSyncTask(); } catch (error) { telemetry.captureError(error, 'sync.background.register'); }
    })();
  }, [user?.id, user?.tenantId]);

  useEffect(() => {
    const online = isProbablyOnline(connectivity);
    const wasOnline = lastOnlineRef.current;
    lastOnlineRef.current = online;
    if (!user || !online) return;
    if (!wasOnline || mode === 'OFFLINE_LAST_VERIFIED') {
      void syncSafely(true);
    } else if (mode === 'OPERATIONAL') {
      void syncSafely(false);
    }
  }, [connectivity.isConnected, connectivity.isInternetReachable, mode, user?.id]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void (async () => {
        const currentUser = useAuthAccessStore.getState().user;
        if (!currentUser) return;
        const network = await getConnectivitySnapshot();
        if (!isProbablyOnline(network)) {
          await refreshSyncSummary(currentUser.tenantId, currentUser.id);
          return;
        }
        const checkedAt = Date.parse(useAuthAccessStore.getState().verifiedAt ?? '');
        const stale = !Number.isFinite(checkedAt) || Date.now() - checkedAt > REVERIFY_AFTER_MS;
        await syncSafely(stale || useAuthAccessStore.getState().mode === 'OFFLINE_LAST_VERIFIED');
      })();
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!user || mode !== 'OPERATIONAL' || !isProbablyOnline(connectivity)) return;
    const checkedAt = Date.parse(verifiedAt ?? '');
    if (Number.isFinite(checkedAt) && Date.now() - checkedAt < 60_000) void syncSafely(false);
  }, [mode, user?.id]);

  useEffect(() => {
    if (!user) {
      lastProfileRef.current = {};
      useAppStore.getState().setSyncSummary({ pending: 0, needsAttention: 0, syncing: false });
    }
  }, [user?.id]);

  return children;
}
