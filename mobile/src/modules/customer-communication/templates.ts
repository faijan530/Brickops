export function normalizeIndianMobile(mobile?: string | null) {
  return mobile && /^[6-9]\d{9}$/.test(mobile) ? `91${mobile}` : null;
}

export function formatShareAmount(value: number | string) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

export function buildInvoiceShareMessage(input: {
  businessName: string;
  invoiceNumber?: string | null;
  customerName?: string | null;
  totalAmount: number | string;
}) {
  return `${input.businessName}\nInvoice ${input.invoiceNumber || ''}${input.customerName ? ` for ${input.customerName}` : ''}\nAmount: ${formatShareAmount(input.totalAmount)}\nPlease find the invoice PDF attached/shared for reference.`.trim();
}

export function buildStatementShareMessage(input: {
  businessName: string;
  customerName: string;
  outstanding: number | string;
}) {
  const outstanding = Math.max(0, Number(input.outstanding || 0));
  return `${input.businessName}\nStatement for ${input.customerName}\nCurrent outstanding: ${formatShareAmount(outstanding)}\nPlease find the latest account statement attached/shared for reference.`;
}

export function buildReceiptShareMessage(input: {
  businessName: string;
  customerName: string;
  receiptNumber: string;
  amount: number | string;
  remainingOutstanding: number | string;
  status: 'ACTIVE' | 'REVERSED';
}) {
  if (input.status === 'REVERSED') {
    return `${input.businessName}\nPayment receipt ${input.receiptNumber} for ${input.customerName} is REVERSED.\nThe attached/shared receipt reflects the current payment status.\nCurrent outstanding: ${formatShareAmount(input.remainingOutstanding)}.`;
  }
  return `${input.businessName}\nPayment received from ${input.customerName}: ${formatShareAmount(input.amount)}\nReceipt: ${input.receiptNumber}\nRemaining outstanding: ${formatShareAmount(input.remainingOutstanding)}\nPlease find the receipt attached/shared for reference.`;
}

export function buildOrderShareMessage(input: {
  businessName: string;
  orderNumber: string;
  summary: string;
  agreedAmount?: number | string;
  expectedDelivery?: string;
  deliveryLocation?: string;
}) {
  return [
    input.businessName,
    `Order ${input.orderNumber}`,
    input.summary,
    input.agreedAmount != null ? `Agreed amount: ${formatShareAmount(input.agreedAmount)}` : null,
    input.expectedDelivery ? `Expected delivery: ${input.expectedDelivery}` : null,
    input.deliveryLocation ? `Delivery: ${input.deliveryLocation}` : null,
  ].filter(Boolean).join('\n');
}

export function buildChallanShareMessage(input: {
  businessName: string;
  challanNumber: string;
  customerName: string;
  dispatchSummary: string;
}) {
  return `${input.businessName}\nDispatch challan ${input.challanNumber}\nCustomer: ${input.customerName}\n${input.dispatchSummary}\nPlease find the challan attached/shared for reference.`;
}
