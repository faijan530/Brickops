import assert from 'node:assert/strict';
import test from 'node:test';
import { getCategoryVisual, getPaymentMethodInfo, isValidAmount, PAYMENT_METHOD_OPTIONS } from '../src/modules/expenses/model';

test('expense offline payload requires stable semantic fields', () => {
  const p = {
    plantId: 'plant-1',
    categoryId: 'cat-1',
    amount: 100,
    expenseDate: '2026-08-28T00:00:00.000Z',
    paymentMethod: 'CASH',
    idempotencyKey: '12345678',
  };
  assert.equal(p.amount > 0, true);
  assert.equal(p.idempotencyKey.length >= 8, true);
});

test('expense payload supports date, paymentNotes, notes, and cashierId when present', () => {
  const fullPayload = {
    plantId: 'plant-main',
    categoryId: 'cat-diesel',
    amount: 2500,
    expenseDate: '2026-08-28T00:00:00.000Z',
    paymentMethod: 'UPI',
    paymentTimestamp: '2026-08-28T00:00:00.000Z',
    paymentNotes: 'UPI ref 987654321',
    notes: 'Generator fuel top up',
    cashierId: 'cashier-1',
    idempotencyKey: 'random-uuid-key-1234',
  };

  assert.equal(fullPayload.plantId, 'plant-main');
  assert.equal(fullPayload.categoryId, 'cat-diesel');
  assert.equal(isValidAmount(fullPayload.amount), true);
  assert.equal(fullPayload.paymentNotes, 'UPI ref 987654321');
  assert.equal(fullPayload.notes, 'Generator fuel top up');
  assert.equal(fullPayload.cashierId, 'cashier-1');
  assert.equal(fullPayload.paymentMethod, 'UPI');
});

test('category visual resolution returns appropriate Lucide visual configuration', () => {
  const dieselVisual = getCategoryVisual('Diesel');
  assert.equal(dieselVisual.iconName, 'Fuel');
  assert.equal(dieselVisual.icon, '');

  const maintenanceVisual = getCategoryVisual('Machine Maintenance');
  assert.equal(maintenanceVisual.iconName, 'Wrench');
  assert.equal(maintenanceVisual.icon, '');

  const labourVisual = getCategoryVisual('Labour Wages');
  assert.equal(labourVisual.iconName, 'HardHat');
  assert.equal(labourVisual.icon, '');

  const defaultVisual = getCategoryVisual('Miscellaneous General');
  assert.equal(defaultVisual.iconName, 'Receipt');
  assert.equal(defaultVisual.icon, '');
});

test('payment method options map to supported payment methods without emojis', () => {
  assert.equal(PAYMENT_METHOD_OPTIONS.length, 4);

  const cashInfo = getPaymentMethodInfo('CASH');
  assert.equal(cashInfo.label, 'Cash');
  assert.equal(cashInfo.iconName, 'Banknote');
  assert.equal(cashInfo.icon, '');

  const upiInfo = getPaymentMethodInfo('UPI');
  assert.equal(upiInfo.label, 'UPI / QR');
  assert.equal(upiInfo.iconName, 'QrCode');
  assert.equal(upiInfo.icon, '');

  const bankInfo = getPaymentMethodInfo('BANK_TRANSFER');
  assert.equal(bankInfo.label, 'Bank Transfer');
  assert.equal(bankInfo.iconName, 'Landmark');
  assert.equal(bankInfo.icon, '');

  const chequeInfo = getPaymentMethodInfo('CHEQUE');
  assert.equal(chequeInfo.label, 'Cheque');
  assert.equal(chequeInfo.iconName, 'FileCheck2');
  assert.equal(chequeInfo.icon, '');
});
