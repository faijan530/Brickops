import assert from 'node:assert/strict';
import test from 'node:test';
import { OUTBOX_ENDPOINTS, validateQueuedPayload } from '../src/core/sync/operation-registry.ts';
import { classifySyncFailure, retryDelayMs } from '../src/core/sync/policy.ts';
import { OUTBOX_OPERATIONS } from '../src/core/sync/types.ts';

test('every supported offline mutation has one verified dispatch endpoint', () => {
  assert.equal(Object.keys(OUTBOX_ENDPOINTS).length, OUTBOX_OPERATIONS.length);
  for (const operation of OUTBOX_OPERATIONS) assert.ok(OUTBOX_ENDPOINTS[operation].startsWith('/'));
});

test('queued payload identity and original plant cannot drift', () => {
  assert.equal(validateQueuedPayload({ clientMutationId: 'm-12345678', plantId: 'plant-a', payload: { idempotencyKey: 'm-12345678', plantId: 'plant-a' } }).ok, true);
  assert.equal(validateQueuedPayload({ clientMutationId: 'm-12345678', plantId: 'plant-a', payload: { idempotencyKey: 'other', plantId: 'plant-a' } }).ok, false);
  assert.equal(validateQueuedPayload({ clientMutationId: 'm-12345678', plantId: 'plant-a', payload: { idempotencyKey: 'm-12345678', plantId: 'plant-b' } }).ok, false);
});

test('sync failure classification protects auth, conflicts and retryable outages', () => {
  assert.equal(classifySyncFailure({ kind: 'UNAUTHORIZED', retryable: false }), 'AUTH_REQUIRED');
  assert.equal(classifySyncFailure({ kind: 'CONFLICT', retryable: false }), 'NEEDS_ATTENTION');
  assert.equal(classifySyncFailure({ kind: 'VALIDATION', retryable: false }), 'NEEDS_ATTENTION');
  assert.equal(classifySyncFailure({ kind: 'NETWORK', retryable: true }), 'RETRY');
  assert.equal(classifySyncFailure({ kind: 'SERVER', retryable: true }), 'RETRY');
});

test('retry backoff grows but is capped at fifteen minutes', () => {
  assert.equal(retryDelayMs(1), 15_000);
  assert.equal(retryDelayMs(2), 30_000);
  assert.equal(retryDelayMs(3), 60_000);
  assert.equal(retryDelayMs(99), 15 * 60_000);
});
