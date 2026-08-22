import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { getAppConfig } from '@/core/config';
import { readSessionCredentials } from '@/core/auth/secure-session';
import { refreshAccessToken } from '@/core/api/client';

async function downloadInvoiceWithToken(saleId: string, uri: string, accessToken: string) {
  return FileSystem.downloadAsync(`${getAppConfig().apiBaseUrl}/invoices/${saleId}/pdf`, uri, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
}

export async function downloadAndShareInvoice(saleId: string, invoiceNumber?: string): Promise<string> {
  const credentials = await readSessionCredentials();
  if (!credentials) throw new Error('NO_SESSION');

  const name = (invoiceNumber || `invoice-${saleId}`).replace(/[^A-Za-z0-9_-]/g, '_');
  const uri = `${FileSystem.cacheDirectory}${name}.pdf`;
  let result = await downloadInvoiceWithToken(saleId, uri, credentials.accessToken);

  if (result.status === 401) {
    const refreshed = await refreshAccessToken();
    if (!refreshed) throw new Error('NO_SESSION');
    result = await downloadInvoiceWithToken(saleId, uri, refreshed);
  }

  if (result.status < 200 || result.status >= 300) throw new Error('DOWNLOAD_FAILED');

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(result.uri, {
      mimeType: 'application/pdf',
      dialogTitle: invoiceNumber ?? 'BrickOps Invoice'
    });
  }

  return result.uri;
}
