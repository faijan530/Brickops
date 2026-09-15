import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveActivePlantId } from '../src/core/plant/plant-preference.ts';
import { normalizeAndValidatePlantCreation } from '../src/modules/management/plant-creation.ts';

test('plant context never selects a plant outside allowed set', () => {
  assert.equal(resolveActivePlantId('old', ['p1', 'p2'], null), 'p1');
  assert.equal(resolveActivePlantId('p2', ['p1', 'p2'], null), 'p2');
  assert.equal(resolveActivePlantId('p2', ['p1', 'p2'], 'p1'), 'p1');
});

test('P2C-12.2 mobile plant creation normalizes valid input', () => {
  const result = normalizeAndValidatePlantCreation({
    name: '  Rewa Plant  ',
    address: '  Industrial Area, Rewa  ',
    state: '  Madhya Pradesh ',
    district: ' Rewa ',
    mobile: '9876543210',
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.payload, {
    name: 'Rewa Plant',
    address: 'Industrial Area, Rewa',
    state: 'Madhya Pradesh',
    district: 'Rewa',
    mobile: '9876543210',
  });
});

test('P2C-12.2 mobile plant creation rejects invalid required data and mobile', () => {
  assert.equal(normalizeAndValidatePlantCreation({ name: 'X', address: 'Valid address', state: 'MP', district: 'Rewa' }).ok, false);
  assert.equal(normalizeAndValidatePlantCreation({ name: 'Plant A', address: 'bad', state: 'MP', district: 'Rewa' }).ok, false);
  const invalidMobile = normalizeAndValidatePlantCreation({
    name: 'Plant A',
    address: 'Industrial Area',
    state: 'MP',
    district: 'Rewa',
    mobile: '1234567890',
  });
  assert.equal(invalidMobile.ok, false);
  if (!invalidMobile.ok) assert.match(invalidMobile.message, /mobile/i);
});
