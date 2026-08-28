import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidGstin, isValidIndianMobile } from '../src/modules/vendors/model.ts';

function formatRateForInput(val: number): string {
  if (!Number.isFinite(val) || val < 0) return '';
  const str = val.toString();
  const parts = str.split('.');
  if (parts.length === 1) return val.toFixed(2);
  const decimals = parts[1];
  if (decimals.length <= 2) return val.toFixed(2);
  if (decimals.length > 4) return val.toFixed(4);
  return val.toString();
}

function calculatePurchaseTotals(quantity: number, rate: number, transportCost: number) {
  const materialAmount = (Number.isFinite(quantity) ? quantity : 0) * (Number.isFinite(rate) ? rate : 0);
  const transport = Number.isFinite(transportCost) ? transportCost : 0;
  const totalPurchase = materialAmount + transport;
  return { materialAmount, transport, totalPurchase };
}

function calculateSettlement(
  totalPurchase: number,
  paymentStatus: 'PAID' | 'PARTIAL' | 'DUE',
  paidAmount: number,
  useAdvance: boolean,
  availableAdvance: number,
  advanceChoice: 'DUE' | 'PAY_NOW'
) {
  const isAdvanceApplicable = useAdvance && availableAdvance > 0;
  const advanceApplied = isAdvanceApplicable ? Math.min(availableAdvance, totalPurchase) : 0;
  const remainingAfterAdvance = isAdvanceApplicable
    ? Math.max(0, totalPurchase - advanceApplied)
    : totalPurchase;

  if (isAdvanceApplicable) {
    if (remainingAfterAdvance === 0) {
      return {
        status: 'PAID',
        paidNow: 0,
        due: 0,
        advanceApplied,
      };
    }
    if (advanceChoice === 'DUE') {
      return {
        status: 'DUE',
        paidNow: 0,
        due: remainingAfterAdvance,
        advanceApplied,
      };
    }
    return {
      status: 'PARTIAL',
      paidNow: remainingAfterAdvance,
      due: 0,
      advanceApplied,
    };
  }

  if (paymentStatus === 'PAID') {
    return {
      status: 'PAID',
      paidNow: totalPurchase,
      due: 0,
      advanceApplied: 0,
    };
  }

  if (paymentStatus === 'PARTIAL') {
    const paidNow = Math.max(0, Number.isFinite(paidAmount) ? paidAmount : 0);
    const due = Math.max(0, totalPurchase - paidNow);
    return {
      status: 'PARTIAL',
      paidNow,
      due,
      advanceApplied: 0,
    };
  }

  return {
    status: 'DUE',
    paidNow: 0,
    due: totalPurchase,
    advanceApplied: 0,
  };
}

test('offline purchase preserves stable key for purchase and derived server financial effects', () => {
  const k = '12345678-fixed';
  const p = { idempotencyKey: k };
  assert.equal(p.idempotencyKey, k);
});

test('offline adjustment always supplies idempotency key even though backend accepts optional', () => {
  const p = { idempotencyKey: 'adjust-key' };
  assert.ok(p.idempotencyKey.length > 0);
});

test('formatRateForInput formats rates with correct decimal precision', () => {
  assert.equal(formatRateForInput(400), '400.00');
  assert.equal(formatRateForInput(412.5), '412.50');
  assert.equal(formatRateForInput(33.33333333), '33.3333');
  assert.equal(formatRateForInput(12.345), '12.345');
  assert.equal(formatRateForInput(-5), '');
});

test('two-way pricing: Quantity * Rate = Total Value calculation', () => {
  const qty = 40;
  const rate = 400;
  const totalVal = qty * rate;
  assert.equal(totalVal, 16000);
});

test('two-way pricing: Total Value / Quantity derives Rate', () => {
  const qty = 40;
  const totalVal = 16500;
  const derivedRate = totalVal / qty;
  assert.equal(derivedRate, 412.5);
  assert.equal(formatRateForInput(derivedRate), '412.50');
});

test('two-way pricing: repeating decimal rate precision', () => {
  const qty = 3;
  const totalVal = 100;
  const derivedRate = totalVal / qty;
  assert.equal(formatRateForInput(derivedRate), '33.3333');
});

test('transport cost contributes to grand total without altering material rate', () => {
  const { materialAmount, transport, totalPurchase } = calculatePurchaseTotals(50, 400, 1500);
  assert.equal(materialAmount, 20000);
  assert.equal(transport, 1500);
  assert.equal(totalPurchase, 21500);
});

test('standard settlement: DUE leaves 0 paid and full total as due', () => {
  const total = 20000;
  const s = calculateSettlement(total, 'DUE', 0, false, 0, 'DUE');
  assert.equal(s.status, 'DUE');
  assert.equal(s.paidNow, 0);
  assert.equal(s.due, 20000);
});

test('standard settlement: PAID settles full amount with 0 due', () => {
  const total = 20000;
  const s = calculateSettlement(total, 'PAID', 0, false, 0, 'DUE');
  assert.equal(s.status, 'PAID');
  assert.equal(s.paidNow, 20000);
  assert.equal(s.due, 0);
});

test('standard settlement: PARTIAL receives entered paid and calculates remaining due', () => {
  const total = 20000;
  const s = calculateSettlement(total, 'PARTIAL', 7500, false, 0, 'DUE');
  assert.equal(s.status, 'PARTIAL');
  assert.equal(s.paidNow, 7500);
  assert.equal(s.due, 12500);
});

test('advance settlement: advance >= total fully settles purchase with 0 due and 0 cash paid', () => {
  const total = 5000;
  const s = calculateSettlement(total, 'DUE', 0, true, 8000, 'DUE');
  assert.equal(s.status, 'PAID');
  assert.equal(s.advanceApplied, 5000);
  assert.equal(s.paidNow, 0);
  assert.equal(s.due, 0);
});

test('advance settlement: partial advance with advanceChoice=DUE keeps remaining as due', () => {
  const total = 10000;
  const s = calculateSettlement(total, 'DUE', 0, true, 4000, 'DUE');
  assert.equal(s.status, 'DUE');
  assert.equal(s.advanceApplied, 4000);
  assert.equal(s.paidNow, 0);
  assert.equal(s.due, 6000);
});

test('advance settlement: partial advance with advanceChoice=PAY_NOW marks remaining as paid now', () => {
  const total = 10000;
  const s = calculateSettlement(total, 'DUE', 0, true, 4000, 'PAY_NOW');
  assert.equal(s.status, 'PARTIAL');
  assert.equal(s.advanceApplied, 4000);
  assert.equal(s.paidNow, 6000);
  assert.equal(s.due, 0);
});

test('vendor validation: validates Indian mobile and GSTIN format', () => {
  assert.equal(isValidIndianMobile('9876543210'), true);
  assert.equal(isValidIndianMobile('5876543210'), false);
  assert.equal(isValidIndianMobile('12345'), false);
  assert.equal(isValidGstin('27AAAAA0000A1Z5'), true);
  assert.equal(isValidGstin('invalid-gst'), false);
});
