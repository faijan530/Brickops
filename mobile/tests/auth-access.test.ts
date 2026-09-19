import assert from 'node:assert/strict';
import test from 'node:test';
import { createLastVerifiedAccess, isOfflineAccessValid, OFFLINE_ACCESS_WINDOW_MS } from '../src/core/auth/access-model.ts';
import { onboardingDestination } from '../src/modules/onboarding/model.ts';
import { operationalSubscriptionStatus } from '../src/modules/subscription/model.ts';
import { validateLogin, validateRegistration } from '../src/modules/auth/validation.ts';
import {
  requiresExplicitPlantReselection,
  shouldForcePlantReselectionNavigation
} from '../src/core/plant/session-plant.ts';
import { resolveActivePlantId } from '../src/core/plant/plant-preference.ts';

const user = { id: 'u1', tenantId: 't1', fullName: 'Owner', role: { name: 'Owner' } };

test('offline access is bounded and expires deterministically', () => {
  const now = Date.UTC(2026, 7, 22, 10, 0, 0);
  const snapshot = createLastVerifiedAccess({ user, tenantId: 't1', allowedPlantIds: ['p1'], subscriptionStatus: 'ACTIVE' }, now);
  assert.equal(isOfflineAccessValid(snapshot, now + OFFLINE_ACCESS_WINDOW_MS - 1), true);
  assert.equal(isOfflineAccessValid(snapshot, now + OFFLINE_ACCESS_WINDOW_MS + 1), false);
});

test('subscription access only treats TRIAL ACTIVE GRACE as operational', () => {
  const base = { id: 's', status: 'ACTIVE', effectiveStatus: 'ACTIVE', plan: { id: 'p', code: 'STARTER', name: 'Starter', trialDays: 0, billingCycle: 'MONTHLY', price: 499, currency: 'INR' } };
  assert.equal(operationalSubscriptionStatus(base), 'ACTIVE');
  assert.equal(operationalSubscriptionStatus({ ...base, effectiveStatus: 'GRACE' }), 'GRACE');
  assert.equal(operationalSubscriptionStatus({ ...base, effectiveStatus: 'EXPIRED' }), null);
});

test('onboarding route follows authoritative server flags', () => {
  assert.equal(onboardingDestination({ plantSetupCompleted: false, masterSetupCompleted: false }), '/onboarding/plant');
  assert.equal(onboardingDestination({ plantSetupCompleted: true, masterSetupCompleted: false }), '/onboarding/masters');
  assert.equal(onboardingDestination({ plantSetupCompleted: true, masterSetupCompleted: true }), '/(tabs)');
});

test('auth validation matches current backend minimums', () => {
  assert.equal(validateLogin('9876543210', 'password'), null);
  assert.equal(validateLogin('x', 'password'), 'IDENTIFIER_REQUIRED');
  assert.equal(validateRegistration({ businessName: 'MJ Bricks', ownerName: 'Mujahid', mobile: '9876543210', password: 'password' }), null);
  assert.equal(validateRegistration({ businessName: 'MJ Bricks', ownerName: 'Mujahid', mobile: '123', password: 'password' }), 'MOBILE_INVALID');
});


test('invalidated or no-longer-allowed canonical plant requires explicit reselection', () => {
  assert.equal(
    requiresExplicitPlantReselection(
      { activePlantId: null, plantReselectionRequired: true },
      ['plant-a', 'plant-b']
    ),
    true
  );
  assert.equal(
    requiresExplicitPlantReselection(
      { activePlantId: 'plant-a', plantReselectionRequired: false },
      ['plant-b']
    ),
    true
  );
  assert.equal(
    requiresExplicitPlantReselection(
      { activePlantId: 'plant-a', plantReselectionRequired: false },
      ['plant-a', 'plant-b']
    ),
    false
  );
});


test('forced plant reselection globally redirects operational routes but not the chooser itself', () => {
  assert.equal(shouldForcePlantReselectionNavigation(true, true, '/production/new'), true);
  assert.equal(shouldForcePlantReselectionNavigation(true, true, '/plant-context'), false);
  assert.equal(shouldForcePlantReselectionNavigation(false, true, '/production/new'), false);
  assert.equal(shouldForcePlantReselectionNavigation(true, false, '/login'), false);
});


test('offline restart preserves the saved allowed plant instead of silently switching to first allowed', () => {
  assert.equal(resolveActivePlantId('plant-b', ['plant-a', 'plant-b'], null), 'plant-b');
  assert.equal(resolveActivePlantId('removed-plant', ['plant-a', 'plant-b'], null), 'plant-a');
});
