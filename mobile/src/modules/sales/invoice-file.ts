import { downloadAuthenticatedFile } from '@/core/api/authenticated-file';

export function downloadAndShareInvoice(saleId: string, invoiceNumber?: string): Promise<string> {
  const name = (invoiceNumber || `invoice-${saleId}`).replace(/[^A-Za-z0-9_-]/g, '_');
  return downloadAuthenticatedFile({
    path: `/invoices/${saleId}/pdf`,
    fileName: `${name}.pdf`,
    mimeType: 'application/pdf',
    shareTitle: invoiceNumber ? `Invoice ${invoiceNumber}` : 'Invoice',
  });
}
