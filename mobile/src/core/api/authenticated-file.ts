import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { readSessionCredentials } from '@/core/auth/secure-session';
import { getAppConfig } from '@/core/config';
import { refreshAccessToken } from './client';

function safeName(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120);
}

async function download(path: string, uri: string, accessToken: string) {
  return FileSystem.downloadAsync(`${getAppConfig().apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`, uri, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
}

export async function downloadAuthenticatedFile(input: { path: string; fileName: string; mimeType: string; shareTitle?: string; share?: boolean }): Promise<string> {
  const credentials = await readSessionCredentials();
  if (!credentials) throw new Error('NO_SESSION');
  const uri = `${FileSystem.cacheDirectory}${safeName(input.fileName)}`;
  let result = await download(input.path, uri, credentials.accessToken);
  if (result.status === 401) {
    const refreshed = await refreshAccessToken();
    if (!refreshed) throw new Error('NO_SESSION');
    result = await download(input.path, uri, refreshed);
  }
  if (result.status < 200 || result.status >= 300) throw new Error('DOWNLOAD_FAILED');
  if (input.share !== false && await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(result.uri, { mimeType: input.mimeType, dialogTitle: input.shareTitle ?? input.fileName });
  }
  return result.uri;
}
