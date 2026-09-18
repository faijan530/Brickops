import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildInvoiceShareMessage,
  buildReceiptShareMessage,
  buildStatementShareMessage,
  normalizeIndianMobile,
} from '../src/modules/customer-communication/templates.ts';

test('p2c-02 mobile sharing normalizes only valid Indian customer numbers', () => {
  assert.equal(normalizeIndianMobile('9876543210'), '919876543210');
  assert.equal(normalizeIndianMobile('123'), null);
  assert.equal(normalizeIndianMobile(null), null);
});

test('p2c-02 mobile statement message does not present advance as customer due', () => {
  const message = buildStatementShareMessage({
    businessName: 'BrickOps Demo',
    customerName: 'Customer One',
    outstanding: -500,
  });
  assert.match(message, /₹0\.00/);
  assert.doesNotMatch(message, /-₹/);
});

test('p2c-02 mobile reversed receipt wording remains explicit', () => {
  const message = buildReceiptShareMessage({
    businessName: 'BrickOps Demo',
    customerName: 'Customer One',
    receiptNumber: 'PAY-20260902-ABCDEF12',
    amount: 1250,
    currentOutstanding: 2500,
    status: 'REVERSED',
  });
  assert.match(message, /REVERSED/);
  assert.doesNotMatch(message, /Payment received from/);
});

test('p2c-02 mobile invoice message uses the values supplied by authoritative sale data', () => {
  const message = buildInvoiceShareMessage({
    businessName: 'BrickOps Demo',
    invoiceNumber: 'INV-101',
    customerName: 'Customer One',
    totalAmount: 2500,
  });
  assert.match(message, /INV-101/);
  assert.match(message, /₹2,500\.00/);
});


test('p2c-02 mobile active receipt uses current-balance wording', () => {
  const message = buildReceiptShareMessage({
    businessName: 'Plant Business',
    customerName: 'Customer One',
    receiptNumber: 'PAY-1',
    amount: 1000,
    currentOutstanding: 1750,
    status: 'ACTIVE',
  });
  assert.match(message, /Current outstanding:/);
  assert.doesNotMatch(message, /Remaining outstanding:/);
});
