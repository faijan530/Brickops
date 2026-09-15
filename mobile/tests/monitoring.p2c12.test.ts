import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canUseOwnerControl,
  confidenceLabel,
  healthLabel,
  labourDuplicationWarning,
  profitabilityMethodologyNote,
  resolvePlantHealth,
} from '../src/modules/monitoring/model.ts';

test('P2C-12 mobile Owner Control is exposed only to Owner', () => {
  assert.equal(canUseOwnerControl('Owner'), true);
  assert.equal(canUseOwnerControl('Manager'), false);
  assert.equal(canUseOwnerControl('Accountant'), false);
  assert.equal(canUseOwnerControl('Supervisor'), false);
  assert.equal(canUseOwnerControl(undefined), false);
});

test('P2C-12 mobile plant health prioritises inactive and critical states', () => {
  assert.equal(
    resolvePlantHealth({ status: 'INACTIVE', alertCount: 3, criticalAlertCount: 1, hasResponsible: false }),
    'INACTIVE'
  );
  assert.equal(
    resolvePlantHealth({ status: 'ACTIVE', alertCount: 1, criticalAlertCount: 1, hasResponsible: true }),
    'CRITICAL'
  );
  assert.equal(healthLabel('CRITICAL'), 'Critical');
});

test('P2C-12 mobile plant health flags alerts or missing responsibility without blocking operations', () => {
  assert.equal(
    resolvePlantHealth({ status: 'ACTIVE', alertCount: 0, criticalAlertCount: 0, hasResponsible: false }),
    'NEEDS_ATTENTION'
  );
  assert.equal(
    resolvePlantHealth({ status: 'ACTIVE', alertCount: 2, criticalAlertCount: 0, hasResponsible: true }),
    'NEEDS_ATTENTION'
  );
  assert.equal(
    resolvePlantHealth({ status: 'ACTIVE', alertCount: 0, criticalAlertCount: 0, hasResponsible: true }),
    'HEALTHY'
  );
});

test('P2C-12 mobile profitability confidence labels stay customer-readable', () => {
  assert.equal(confidenceLabel('HIGH'), 'High confidence');
  assert.equal(confidenceLabel('PARTIAL'), 'Partial costing');
  assert.equal(confidenceLabel('LOW'), 'Low confidence');
});

test('P2C-12 mobile profitability explanation protects accounting semantics', () => {
  const note = profitabilityMethodologyNote();
  assert.match(note, /GST is excluded/i);
  assert.match(note, /purchases are shown separately/i);
  assert.match(note, /not.*COGS|instead of being deducted as COGS/i);
  assert.match(note, /valuation was trusted/i);
  assert.match(labourDuplicationWarning(), /do not count them twice/i);
});
