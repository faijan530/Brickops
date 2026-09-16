export const CASHIER_FUNDING_SOURCE_TYPES = [
  'OWNER_CONTRIBUTION',
  'LOAN_RECEIVED',
  'ACCOUNT_TRANSFER',
  'OTHER_RECEIPT',
] as const;

export type CashierFundingSourceType = (typeof CASHIER_FUNDING_SOURCE_TYPES)[number];

export type CashierFundingForm = {
  sourceType: CashierFundingSourceType;
  sourceName: string;
  amount: string;
  transactionDate: string;
  referenceNumber: string;
  remarks: string;
};

export const CASHIER_FUNDING_OPTIONS: ReadonlyArray<{
  value: CashierFundingSourceType;
  label: string;
  shortLabel: string;
}> = [
  { value: 'OWNER_CONTRIBUTION', label: 'Owner / Partner Funds', shortLabel: 'Owner Funds' },
  { value: 'LOAN_RECEIVED', label: 'Borrowed Money', shortLabel: 'Borrowed Money' },
  { value: 'ACCOUNT_TRANSFER', label: 'Business Account Transfer', shortLabel: 'Account Transfer' },
  { value: 'OTHER_RECEIPT', label: 'Other Source', shortLabel: 'Other Receipt' },
];

export function fundingSourceNameLabel(sourceType: CashierFundingSourceType) {
  switch (sourceType) {
    case 'OWNER_CONTRIBUTION':
      return 'Provided By';
    case 'LOAN_RECEIVED':
      return 'Borrowed From';
    case 'ACCOUNT_TRANSFER':
      return 'From Account / Source';
    case 'OTHER_RECEIPT':
      return 'Source Name';
  }
}

export function fundingSourceNamePlaceholder(sourceType: CashierFundingSourceType) {
  switch (sourceType) {
    case 'OWNER_CONTRIBUTION':
      return 'e.g. Owner, Partner name';
    case 'LOAN_RECEIVED':
      return 'e.g. Rajesh, Bank, Lender name';
    case 'ACCOUNT_TRANSFER':
      return 'e.g. Business bank account';
    case 'OTHER_RECEIPT':
      return 'e.g. Refund, reimbursement';
  }
}

export function fundingDisplayTransactionType(input: {
  transactionType: string;
  referenceType?: string | null;
  fundingSourceType?: string;
}) {
  if (input.transactionType !== 'MANUAL_CREDIT') return input.transactionType;

  switch (input.fundingSourceType) {
    case 'OWNER_CONTRIBUTION':
      return 'Owner Funds';
    case 'LOAN_RECEIVED':
      return 'Borrowed Money';
    case 'ACCOUNT_TRANSFER':
      return 'Account Transfer';
    case 'OTHER_RECEIPT':
      return 'Other Receipt';
    default:
      break;
  }

  if (input.referenceType === 'CASH_HANDOVER') return 'MANUAL_CREDIT';
  return 'Manual Credit';
}

export function validateCashierFundingForm(form: CashierFundingForm): string | null {
  const amount = Number(form.amount);
  if (!Number.isFinite(amount) || amount <= 0) return 'Enter an amount greater than zero.';
  if (amount > 999_999_999_999.99) return 'Amount is above the supported limit.';
  if (Number(amount.toFixed(2)) !== amount) return 'Amount can have at most two decimal places.';

  if (form.sourceName.trim().length < 2) {
    return `${fundingSourceNameLabel(form.sourceType)} must be at least 2 characters.`;
  }
  if (form.sourceName.trim().length > 160) return 'Source name is too long.';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.transactionDate)) {
    return 'Enter the date in YYYY-MM-DD format.';
  }
  const parsed = new Date(`${form.transactionDate}T12:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== form.transactionDate) {
    return 'Enter a valid transaction date.';
  }

  if (form.referenceNumber.trim().length > 100) return 'Reference number is too long.';
  if (form.remarks.trim().length > 1000) return 'Notes are too long.';
  if (form.sourceType === 'OTHER_RECEIPT' && !form.remarks.trim()) {
    return 'Please add a reason or note for Other Source.';
  }

  return null;
}

export function fundingTransactionIsoDate(date: string) {
  return new Date(`${date}T12:00:00.000Z`).toISOString();
}
