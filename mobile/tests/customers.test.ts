import assert from 'node:assert/strict';
import test from 'node:test';
import {
  balanceSemantic,
  calculateGstinCheckCharacter,
  isGstinStateConsistent,
  isValidCustomerPayment,
  isValidGstin,
  isValidIndianMobile,
  stateCodeFromName,
} from '../src/modules/customers/model.ts';

test('customer money semantics stay separate', () => {
  assert.equal(balanceSemantic(500, 0), 'OUTSTANDING');
  assert.equal(balanceSemantic(0, 500), 'ADVANCE');
  assert.equal(balanceSemantic(0, 0), 'SETTLED');
  assert.equal(balanceSemantic(10, 5), 'MIXED');
});

test('customer payment and Indian mobile identifiers validate locally', () => {
  assert.equal(isValidCustomerPayment(1), true);
  assert.equal(isValidCustomerPayment(0), false);
  assert.equal(isValidIndianMobile('9876543210'), true);
  assert.equal(isValidIndianMobile('123'), false);
  assert.equal(isValidIndianMobile(''), true);
});

test('GSTIN validation checks the real checksum instead of format only', () => {
  const first14 = '23AAAAA0000A1Z';
  const check = calculateGstinCheckCharacter(first14);
  assert.ok(check);
  const valid = `${first14}${check}`;

  assert.equal(isValidGstin(valid), true);
  assert.equal(isValidGstin(`${first14}${check === '0' ? '1' : '0'}`), false);
  assert.equal(isValidGstin('22AAAAA0000A1Z5'), false);
  assert.equal(isValidGstin('bad'), false);
  assert.equal(isValidGstin(''), true);
});

test('GSTIN state must match the customer state used for place of supply', () => {
  const first14 = '23AAAAA0000A1Z';
  const gstin = `${first14}${calculateGstinCheckCharacter(first14)}`;

  assert.equal(stateCodeFromName('Madhya Pradesh'), '23');
  assert.equal(stateCodeFromName('23'), '23');
  assert.equal(isGstinStateConsistent(gstin, 'Madhya Pradesh'), true);
  assert.equal(isGstinStateConsistent(gstin, 'Maharashtra'), false);
  assert.equal(isGstinStateConsistent('', 'Madhya Pradesh'), true);
});
