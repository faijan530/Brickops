import assert from 'node:assert/strict';
import test from 'node:test';
import { extractApiError, unwrapApiPayload } from '../src/core/api/envelope.ts';
import { classifyHttpStatus, isRetryableMethod } from '../src/core/api/errors.ts';
import { resolveSupportedLocale } from '../src/core/i18n/locale.ts';
import { DATABASE_MIGRATIONS, DATABASE_SCHEMA_VERSION, validateMigrationPlan } from '../src/core/storage/schema.ts';
import { canTransitionSyncStatus } from '../src/core/sync/model.ts';

test('HTTP errors classify authorization, validation and transient server errors', () => {
  assert.deepEqual(classifyHttpStatus(401), { kind: 'UNAUTHORIZED', retryable: false });
  assert.deepEqual(classifyHttpStatus(422), { kind: 'VALIDATION', retryable: false });
  assert.deepEqual(classifyHttpStatus(503), { kind: 'SERVER', retryable: true });
});

test('non-idempotent write retry requires a stable idempotency key', () => {
  assert.equal(isRetryableMethod('GET'), true);
  assert.equal(isRetryableMethod('POST'), false);
  assert.equal(isRetryableMethod('POST', 'mutation-1'), true);
});

test('BrickOps success envelope unwraps data and errors preserve backend errorCode', () => {
  assert.deepEqual(
    unwrapApiPayload<{ id: string }>({ success: true, message: 'OK', data: { id: 'abc' } }),
    { id: 'abc' }
  );
  assert.deepEqual(
    extractApiError({
      success: false,
      message: 'Invalid credentials',
      errorCode: 'AUTH_INVALID',
      error: { code: 'AUTH_INVALID', userMessage: 'Invalid credentials' }
    }),
    { message: 'Invalid credentials', code: 'AUTH_INVALID' }
  );
});

test('locale resolution uses canonical Indian locale IDs', () => {
  assert.equal(resolveSupportedLocale(['hi-Latn-IN']), 'hi-Latn-IN');
  assert.equal(resolveSupportedLocale(['hi']), 'hi-IN');
  assert.equal(resolveSupportedLocale(['mr']), 'mr-IN');
  assert.equal(resolveSupportedLocale(['xx-ZZ']), 'en-IN');
});

test('sync state machine does not allow a synced record to be retried', () => {
  assert.equal(canTransitionSyncStatus('PENDING', 'SYNCING'), true);
  assert.equal(canTransitionSyncStatus('SYNCING', 'SYNCED'), true);
  assert.equal(canTransitionSyncStatus('SYNCED', 'PENDING'), false);
  assert.equal(canTransitionSyncStatus('NEEDS_ATTENTION', 'PENDING'), true);
});

test('database migrations are sequential and schema version matches the plan', () => {
  assert.equal(validateMigrationPlan(DATABASE_MIGRATIONS), true);
  assert.equal(DATABASE_SCHEMA_VERSION, DATABASE_MIGRATIONS.length);
});
