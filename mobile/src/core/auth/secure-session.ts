import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'brickops.session.credentials.v1';

export type SessionCredentials = {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
};

const secureOptions: SecureStore.SecureStoreOptions = {
  keychainService: 'brickops.session',
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY
};

function isSessionCredentials(value: unknown): value is SessionCredentials {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<SessionCredentials>;
  return Boolean(candidate.accessToken && candidate.refreshToken && candidate.sessionId);
}

export async function readSessionCredentials(): Promise<SessionCredentials | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY, secureOptions);
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isSessionCredentials(parsed)) {
      await clearSessionCredentials();
      return null;
    }
    return parsed;
  } catch {
    await clearSessionCredentials();
    return null;
  }
}

export async function writeSessionCredentials(credentials: SessionCredentials): Promise<void> {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(credentials), secureOptions);
}

export async function updateAccessToken(accessToken: string): Promise<boolean> {
  const current = await readSessionCredentials();
  if (!current) return false;
  await writeSessionCredentials({ ...current, accessToken });
  return true;
}

export async function clearSessionCredentials(): Promise<void> {
  await SecureStore.deleteItemAsync(SESSION_KEY, secureOptions);
}
