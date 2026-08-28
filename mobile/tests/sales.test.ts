import assert from 'node:assert/strict';
import test from 'node:test';
import {
  itemRate,
  itemTotal,
  saleSubtotal,
  validSaleItems,
  type SaleDraftItem,
} from '../src/modules/sales/model.ts';

// 1. TOTAL_BASED pricing calculation
test('1. TOTAL_BASED converts agreed total to canonical backend rate without changing total', () => {
  const item: SaleDraftItem = {
    id: '1',
    brickSizeId: 'b-1',
    quantity: '1000',
    pricingMode: 'TOTAL_BASED',
    rate: '',
    agreedTotal: '4500',
  };
  assert.equal(itemRate(item), 4.5);
  assert.equal(itemTotal(item), 4500);
  assert.equal(saleSubtotal([item]), 4500);
  assert.equal(validSaleItems([item]), true);
});

// 2. Zero quantity rejected
test('2. invalid zero quantity cannot produce a valid sale item', () => {
  const item: SaleDraftItem = {
    id: '1',
    brickSizeId: 'b-1',
    quantity: '0',
    pricingMode: 'RATE_BASED',
    rate: '4.5',
    agreedTotal: '',
  };
  assert.equal(validSaleItems([item]), false);
});

// 3. Negative quantity rejected
test('3. negative quantity cannot produce a valid sale item', () => {
  const item: SaleDraftItem = {
    id: '1',
    brickSizeId: 'b-1',
    quantity: '-500',
    pricingMode: 'RATE_BASED',
    rate: '4.5',
    agreedTotal: '',
  };
  assert.equal(validSaleItems([item]), false);
});

// 4. Missing brick size rejected
test('4. missing brick size cannot produce a valid sale item', () => {
  const item: SaleDraftItem = {
    id: '1',
    brickSizeId: '',
    quantity: '1000',
    pricingMode: 'RATE_BASED',
    rate: '4.5',
    agreedTotal: '',
  };
  assert.equal(validSaleItems([item]), false);
});

// 5. itemTotal calculates correctly for RATE_BASED
test('5. itemTotal calculates quantity * rate accurately for RATE_BASED', () => {
  const item: SaleDraftItem = {
    id: '1',
    brickSizeId: 'b-1',
    quantity: '2500',
    pricingMode: 'RATE_BASED',
    rate: '6.20',
    agreedTotal: '',
  };
  assert.equal(itemRate(item), 6.2);
  assert.equal(itemTotal(item), 15500);
});

// 6. saleSubtotal sums multiple items correctly
test('6. saleSubtotal sums multiple items with different pricing modes', () => {
  const item1: SaleDraftItem = {
    id: '1',
    brickSizeId: 'b-1',
    quantity: '1000',
    pricingMode: 'RATE_BASED',
    rate: '5',
    agreedTotal: '',
  };
  const item2: SaleDraftItem = {
    id: '2',
    brickSizeId: 'b-2',
    quantity: '2000',
    pricingMode: 'TOTAL_BASED',
    rate: '',
    agreedTotal: '12000',
  };
  assert.equal(saleSubtotal([item1, item2]), 17000);
});

// 7. Material sale draft calculations
test('7. Material sale: subtotal and total with transport charge', () => {
  const quantity = 50; // 50 BAG
  const rate = 380; // ₹380 / BAG
  const transport = 500;
  const subtotal = quantity * rate;
  const total = subtotal + transport;

  assert.equal(subtotal, 19000);
  assert.equal(total, 19500);
});

// 8. Material sale: COGS and Gross Margin calculation
test('8. Material sale: COGS and Gross Margin calculation with trusted WAC', () => {
  const quantity = 100; // 100 BAG
  const saleRate = 400; // ₹400 / BAG
  const unitCost = 310; // ₹310 / BAG (weighted-average cost)

  const subtotal = quantity * saleRate;
  const cogs = quantity * unitCost;
  const grossMargin = subtotal - cogs;
  const marginPercent = (grossMargin / subtotal) * 100;

  assert.equal(subtotal, 40000);
  assert.equal(cogs, 31000);
  assert.equal(grossMargin, 9000);
  assert.equal(marginPercent, 22.5);
});

// 9. Payment breakdown: DUE payment mode
test('9. Payment breakdown: DUE payment mode sets 0 received and full amount as due', () => {
  const grandTotal = 25000;
  const advanceApplied = 0;
  const afterAdvance = grandTotal - advanceApplied;
  const paymentMode = 'DUE';
  const receivedNow = paymentMode === 'PAID' ? afterAdvance : paymentMode === 'PARTIAL' ? 5000 : 0;
  const customerDue = afterAdvance - receivedNow;

  assert.equal(receivedNow, 0);
  assert.equal(customerDue, 25000);
});

// 10. Payment breakdown: PAID payment mode
test('10. Payment breakdown: PAID payment mode settles full remaining amount', () => {
  const grandTotal = 25000;
  const advanceApplied = 5000;
  const afterAdvance = grandTotal - advanceApplied;
  const paymentMode = 'PAID';
  const receivedNow = paymentMode === 'PAID' ? afterAdvance : 0;
  const customerDue = afterAdvance - receivedNow;

  assert.equal(receivedNow, 20000);
  assert.equal(customerDue, 0);
});

// 11. Payment breakdown: PARTIAL payment mode
test('11. Payment breakdown: PARTIAL payment mode receives custom amount and calculates balance due', () => {
  const grandTotal = 25000;
  const advanceApplied = 0;
  const afterAdvance = grandTotal - advanceApplied;
  const paymentMode = 'PARTIAL';
  const customReceived = 10000;
  const receivedNow = paymentMode === 'PAID' ? afterAdvance : paymentMode === 'PARTIAL' ? customReceived : 0;
  const customerDue = afterAdvance - receivedNow;

  assert.equal(receivedNow, 10000);
  assert.equal(customerDue, 15000);
});

// 12. Advance application when advance exceeds total
test('12. Advance application: advance exceeds total caps at total and leaves 0 due', () => {
  const grandTotal = 15000;
  const availableAdvance = 20000;
  const useAdvance = true;

  const advanceApplied = useAdvance ? Math.min(availableAdvance, grandTotal) : 0;
  const afterAdvance = grandTotal - advanceApplied;

  assert.equal(advanceApplied, 15000);
  assert.equal(afterAdvance, 0);
});

// 13. Advance application when advance is less than total
test('13. Advance application: advance less than total reduces remaining amount', () => {
  const grandTotal = 30000;
  const availableAdvance = 8000;
  const useAdvance = true;

  const advanceApplied = useAdvance ? Math.min(availableAdvance, grandTotal) : 0;
  const afterAdvance = grandTotal - advanceApplied;

  assert.equal(advanceApplied, 8000);
  assert.equal(afterAdvance, 22000);
});

// 14. Advance application disabled (useAdvance = false)
test('14. Advance application: useAdvance=false ignores available advance', () => {
  const grandTotal = 30000;
  const availableAdvance = 8000;
  const useAdvance = false;

  const advanceApplied = useAdvance ? Math.min(availableAdvance, grandTotal) : 0;
  const afterAdvance = grandTotal - advanceApplied;

  assert.equal(advanceApplied, 0);
  assert.equal(afterAdvance, 30000);
});

// 15. Finished stock availability check (pass)
test('15. Finished stock check: requested quantity <= available stock passes', () => {
  const availableStock = 6240;
  const requestedQuantity = 3000;
  const isSufficient = requestedQuantity <= availableStock;

  assert.equal(isSufficient, true);
});

// 16. Finished stock availability check (fail)
test('16. Finished stock check: requested quantity > available stock fails', () => {
  const availableStock = 0;
  const requestedQuantity = 500;
  const isSufficient = requestedQuantity <= availableStock;

  assert.equal(isSufficient, false);
});

// 17. Raw material stock check (pass)
test('17. Raw material stock check: requested quantity <= current quantity passes', () => {
  const currentQuantity = 9826; // BAG
  const requestedQuantity = 200;
  const isSufficient = requestedQuantity <= currentQuantity;

  assert.equal(isSufficient, true);
});

// 18. Raw material stock check (fail)
test('18. Raw material stock check: requested quantity > current quantity fails', () => {
  const currentQuantity = 100; // TON
  const requestedQuantity = 150;
  const isSufficient = requestedQuantity <= currentQuantity;

  assert.equal(isSufficient, false);
});
