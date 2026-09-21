export const IMPORTANT_NOTIFICATION_CHANNEL = 'brickops-important';
export const URGENT_NOTIFICATION_CHANNEL = 'brickops-urgent';
export const PUSH_TOKEN_STORAGE_KEY = 'brickops.notifications.expoPushToken';
export const PUSH_TOKEN_REGISTERED_AT_KEY = 'brickops.notifications.expoPushTokenRegisteredAt';
export const PUSH_TOKEN_REREGISTER_MS = 24 * 60 * 60 * 1000;

const NOTIFICATION_STATIC_PATHS = new Set([
  '/notifications',
  '/action-centre',
  '/inventory',
  '/production',
  '/expenses',
  '/labour',
  '/cashier',
  '/subscription',
  '/more',
]);

const ENTITY_NOTIFICATION_PATH = /^\/(sales|customers|vendors)\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isSafeMobileNotificationPath(value: unknown): value is string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('://')) return false;
  return NOTIFICATION_STATIC_PATHS.has(value) || ENTITY_NOTIFICATION_PATH.test(value);
}

export function notificationChannelForPriority(priority: unknown): string {
  return String(priority ?? '').toUpperCase() === 'URGENT'
    ? URGENT_NOTIFICATION_CHANNEL
    : IMPORTANT_NOTIFICATION_CHANNEL;
}

export function shouldRequestPermission(existingStatus: string | null | undefined): boolean {
  return existingStatus == null || existingStatus === 'undetermined';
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


export function isValidNotificationId(value: unknown): value is string {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function shouldRegisterPushToken(input: {
  token: string;
  storedToken?: string | null;
  registeredAt?: string | null;
  now?: number;
  maxAgeMs?: number;
}) {
  if (!input.storedToken || input.storedToken !== input.token) return true;
  const registeredAt = Number(input.registeredAt);
  if (!Number.isFinite(registeredAt) || registeredAt <= 0) return true;
  const now = input.now ?? Date.now();
  return now - registeredAt >= (input.maxAgeMs ?? PUSH_TOKEN_REREGISTER_MS);
}
