import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CASHIER_FUNDING_OPTIONS,
  fundingDisplayTransactionType,
  fundingSourceNameLabel,
  fundingTransactionIsoDate,
  validateCashierFundingForm,
  type CashierFundingForm,
} from '../src/modules/cashier/funding';

function validForm(overrides: Partial<CashierFundingForm> = {}): CashierFundingForm {
  return {
    sourceType: 'OWNER_CONTRIBUTION',
    sourceName: 'Owner',
    amount: '50000',
    transactionDate: '2026-09-16',
    referenceNumber: '',
    remarks: '',
    ...overrides,
  };
}

test('cashier funding exposes all approved source classifications', () => {
  assert.deepEqual(
    CASHIER_FUNDING_OPTIONS.map((option) => option.value),
    ['OWNER_CONTRIBUTION', 'LOAN_RECEIVED', 'ACCOUNT_TRANSFER', 'OTHER_RECEIPT']
  );
  assert.equal(fundingSourceNameLabel('OWNER_CONTRIBUTION'), 'Provided By');
  assert.equal(fundingSourceNameLabel('LOAN_RECEIVED'), 'Borrowed From');
  assert.equal(fundingSourceNameLabel('ACCOUNT_TRANSFER'), 'From Account / Source');
  assert.equal(fundingSourceNameLabel('OTHER_RECEIPT'), 'Source Name');
});

test('cashier funding validates financial and audit fields', () => {
  assert.equal(validateCashierFundingForm(validForm()), null);
  assert.equal(validateCashierFundingForm(validForm({ amount: '0' })), 'Enter an amount greater than zero.');
  assert.equal(
    validateCashierFundingForm(validForm({ amount: '100.123' })),
    'Amount can have at most two decimal places.'
  );
  assert.equal(validateCashierFundingForm(validForm({ amount: '100.12' })), null);
  assert.equal(validateCashierFundingForm(validForm({ sourceName: 'A' })), 'Provided By must be at least 2 characters.');
  assert.equal(validateCashierFundingForm(validForm({ transactionDate: '2026-02-31' })), 'Enter a valid transaction date.');
  assert.equal(
    validateCashierFundingForm(validForm({ sourceType: 'OTHER_RECEIPT', sourceName: 'Refund', remarks: '' })),
    'Please add a reason or note for Other Source.'
  );
  assert.equal(
    validateCashierFundingForm(validForm({ sourceType: 'OTHER_RECEIPT', sourceName: 'Refund', remarks: 'Vendor refund' })),
    null
  );
});

test('cashier funding uses a stable noon UTC transaction timestamp for entered business date', () => {
  assert.equal(fundingTransactionIsoDate('2026-09-16'), '2026-09-16T12:00:00.000Z');
});

test('cashier ledger display keeps external funding distinct from cash handover receipts', () => {
  assert.equal(
    fundingDisplayTransactionType({
      transactionType: 'MANUAL_CREDIT',
      referenceType: 'CASHIER_FUNDING:OWNER_CONTRIBUTION',
      fundingSourceType: 'OWNER_CONTRIBUTION',
    }),
    'Owner Funds'
  );
  assert.equal(
    fundingDisplayTransactionType({
      transactionType: 'MANUAL_CREDIT',
      referenceType: 'CASHIER_FUNDING:LOAN_RECEIVED',
      fundingSourceType: 'LOAN_RECEIVED',
    }),
    'Borrowed Money'
  );
  assert.equal(
    fundingDisplayTransactionType({
      transactionType: 'MANUAL_CREDIT',
      referenceType: 'CASH_HANDOVER',
    }),
    'MANUAL_CREDIT'
  );
  assert.equal(
    fundingDisplayTransactionType({
      transactionType: 'MANUAL_CREDIT',
      referenceType: 'LEGACY_MANUAL',
    }),
    'Manual Credit'
  );
  assert.equal(
    fundingDisplayTransactionType({
      transactionType: 'CUSTOMER_PAYMENT',
      referenceType: 'CUSTOMER_PAYMENT',
    }),
    'CUSTOMER_PAYMENT'
  );
});
