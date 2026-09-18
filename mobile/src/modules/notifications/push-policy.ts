export const IMPORTANT_NOTIFICATION_CHANNEL = 'brickops-important';
export const URGENT_NOTIFICATION_CHANNEL = 'brickops-urgent';
export const PUSH_TOKEN_STORAGE_KEY = 'brickops.notifications.expoPushToken';

export function isSafeMobileNotificationPath(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.includes('://');
}

export function notificationChannelForPriority(priority: unknown): string {
  return String(priority ?? '').toUpperCase() === 'URGENT'
    ? URGENT_NOTIFICATION_CHANNEL
    : IMPORTANT_NOTIFICATION_CHANNEL;
}

export function shouldRequestPermission(existingStatus: string | null | undefined): boolean {
  return existingStatus !== 'granted';
}

export function canRegisterPushToken(status: string | null | undefined, projectId: string | null | undefined): boolean {
  return status === 'granted' && Boolean(projectId && projectId.trim());
}

export async function handleTokenDisableSafe(
  disableFn: (token: string) => Promise<unknown>,
  token: string | null | undefined,
  onError?: (err: unknown) => void
): Promise<boolean> {
  if (!token) return true;
  try {
    await disableFn(token);
    return true;
  } catch (error) {
    onError?.(error);
    return false;
  }
}
