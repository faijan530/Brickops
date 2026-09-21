import { Share } from 'react-native';
import * as Linking from 'expo-linking';
import * as Sharing from 'expo-sharing';
import { downloadAuthenticatedFile } from '@/core/api/authenticated-file';
import { normalizeIndianMobile } from './templates';

export {
  buildChallanShareMessage,
  buildInvoiceShareMessage,
  buildOrderShareMessage,
  buildReceiptShareMessage,
  buildStatementShareMessage,
  formatShareAmount,
  normalizeIndianMobile,
} from './templates';

export async function shareAuthenticatedPdf(input: {
  path: string;
  fileName: string;
  title: string;
}) {
  const uri = await downloadAuthenticatedFile({
    path: input.path,
    fileName: input.fileName,
    mimeType: 'application/pdf',
    shareTitle: input.title,
    share: false,
  });
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Native file sharing is not available on this device.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: input.title,
  });
  return 'Share opened.';
}

export async function openWhatsAppMessage(input: {
  message: string;
  mobile?: string | null;
  title?: string;
}) {
  const mobile = normalizeIndianMobile(input.mobile);
  const url = mobile
    ? `https://wa.me/${mobile}?text=${encodeURIComponent(input.message)}`
    : `https://wa.me/?text=${encodeURIComponent(input.message)}`;

  try {
    await Linking.openURL(url);
    return 'WhatsApp message opened.';
  } catch {
    await Share.share({ message: input.message, title: input.title ?? 'Share message' });
    return 'Share opened.';
  }
}
