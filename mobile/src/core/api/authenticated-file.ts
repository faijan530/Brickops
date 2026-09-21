import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { readSessionCredentials } from '@/core/auth/secure-session';
import { getAppConfig } from '@/core/config';
import { refreshAccessToken } from './client';

function safeName(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120);
}

function serverFileName(headers?: Record<string, string>): string | null {
  if (!headers) return null;
  const disposition =
    headers['content-disposition'] ??
    headers['Content-Disposition'] ??
    '';
  const utf8 = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (utf8) {
    try {
      return decodeURIComponent(utf8.replace(/^["']|["']$/g, ''));
    } catch {
      // Fall through to the ASCII filename.
    }
  }
  return disposition.match(/filename="([^"]+)"/i)?.[1] ?? null;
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

  const responseHeaders = (result as unknown as { headers?: Record<string, string> }).headers;
  const responseFileName = serverFileName(responseHeaders);
  let finalUri = result.uri;
  let finalFileName = input.fileName;

  if (responseFileName) {
    const safeServerName = safeName(responseFileName);
    const targetUri = `${FileSystem.cacheDirectory}${safeServerName}`;
    if (targetUri !== result.uri) {
      await FileSystem.deleteAsync(targetUri, { idempotent: true }).catch(() => undefined);
      await FileSystem.moveAsync({ from: result.uri, to: targetUri });
      finalUri = targetUri;
      finalFileName = responseFileName;
    }
  }

  if (input.share !== false && await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(finalUri, {
      mimeType: input.mimeType,
      dialogTitle: input.shareTitle ?? finalFileName
    });
  }
  return finalUri;
}
