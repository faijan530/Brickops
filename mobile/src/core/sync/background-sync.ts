import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { ApiRequestError } from '@/core/api/client';
import { clearLastVerifiedAccess } from '@/core/auth/access-snapshot';
import { getConnectivitySnapshot, isProbablyOnline } from '@/core/connectivity/network';
import { telemetry } from '@/core/telemetry/telemetry';
import { runOutboxSync } from './engine';
import { verifyServerAccessForBackgroundSync } from './server-access';

export const BACKGROUND_SYNC_TASK = 'brickops-background-sync-v1';

if (!TaskManager.isTaskDefined(BACKGROUND_SYNC_TASK)) {
  TaskManager.defineTask(BACKGROUND_SYNC_TASK, async () => {
    try {
      const connectivity = await getConnectivitySnapshot();
      if (!isProbablyOnline(connectivity)) return BackgroundTask.BackgroundTaskResult.Success;
      const access = await verifyServerAccessForBackgroundSync();
      if (!access) return BackgroundTask.BackgroundTaskResult.Success;
      const result = await runOutboxSync({ ...access, force: false });
      if (result.authRequired) await clearLastVerifiedAccess();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch (error) {
      if (error instanceof ApiRequestError && error.detail.kind === 'UNAUTHORIZED') await clearLastVerifiedAccess();
      telemetry.captureError(error, 'sync.background');
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function registerBackgroundSyncTask(): Promise<void> {
  if (!(await TaskManager.isAvailableAsync())) return;
  if (await TaskManager.isTaskRegisteredAsync(BACKGROUND_SYNC_TASK)) return;
  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
  await BackgroundTask.registerTaskAsync(BACKGROUND_SYNC_TASK, { minimumInterval: 15 });
}

export async function unregisterBackgroundSyncTask(): Promise<void> {
  try {
    if (await TaskManager.isTaskRegisteredAsync(BACKGROUND_SYNC_TASK)) {
      await BackgroundTask.unregisterTaskAsync(BACKGROUND_SYNC_TASK);
    }
  } catch (error) {
    telemetry.captureError(error, 'sync.background.unregister');
  }
}
