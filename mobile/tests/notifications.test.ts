import assert from 'node:assert/strict';
import test from 'node:test';
import {
  IMPORTANT_NOTIFICATION_CHANNEL,
  PUSH_TOKEN_REREGISTER_MS,
  URGENT_NOTIFICATION_CHANNEL,
  canRegisterPushToken,
  handleTokenDisableSafe,
  isSafeMobileNotificationPath,
  isValidNotificationId,
  notificationChannelForPriority,
  shouldRegisterPushToken,
  shouldRequestPermission
} from '../src/modules/notifications/push-policy.ts';

test('isSafeMobileNotificationPath permits only safe internal relative paths', () => {
  // Safe relative internal paths
  assert.equal(isSafeMobileNotificationPath('/notifications'), true);
  assert.equal(isSafeMobileNotificationPath('/sales/11111111-1111-4111-8111-111111111111'), true);
  assert.equal(isSafeMobileNotificationPath('/customers/22222222-2222-4222-8222-222222222222'), true);
  assert.equal(isSafeMobileNotificationPath('/vendors/33333333-3333-4333-8333-333333333333'), true);
  assert.equal(isSafeMobileNotificationPath('/action-centre'), true);
  assert.equal(isSafeMobileNotificationPath('/inventory'), true);
  assert.equal(isSafeMobileNotificationPath('/expenses'), true);
  assert.equal(isSafeMobileNotificationPath('/subscription'), true);
  assert.equal(isSafeMobileNotificationPath('/dashboard/expenses'), false);
  assert.equal(isSafeMobileNotificationPath('/unknown-route'), false);
  assert.equal(isSafeMobileNotificationPath('/sales/not-a-uuid'), false);

  // Unsafe / external URLs
  assert.equal(isSafeMobileNotificationPath('https://malicious.com'), false);
  assert.equal(isSafeMobileNotificationPath('http://malicious.com'), false);
  assert.equal(isSafeMobileNotificationPath('javascript:alert(1)'), false);
  assert.equal(isSafeMobileNotificationPath('//malicious.com/phishing'), false);
  assert.equal(isSafeMobileNotificationPath('ftp://files.com'), false);

  // Invalid / non-path values
  assert.equal(isSafeMobileNotificationPath(''), false);
  assert.equal(isSafeMobileNotificationPath('sales/123'), false);
  assert.equal(isSafeMobileNotificationPath(null), false);
  assert.equal(isSafeMobileNotificationPath(undefined), false);
  assert.equal(isSafeMobileNotificationPath(123), false);
  assert.equal(isSafeMobileNotificationPath({}), false);
});

test('notificationChannelForPriority maps priorities to appropriate urgency channels', () => {
  assert.equal(notificationChannelForPriority('URGENT'), URGENT_NOTIFICATION_CHANNEL);
  assert.equal(notificationChannelForPriority('urgent'), URGENT_NOTIFICATION_CHANNEL);
  assert.equal(notificationChannelForPriority('HIGH'), IMPORTANT_NOTIFICATION_CHANNEL);
  assert.equal(notificationChannelForPriority('NORMAL'), IMPORTANT_NOTIFICATION_CHANNEL);
  assert.equal(notificationChannelForPriority('LOW'), IMPORTANT_NOTIFICATION_CHANNEL);
  assert.equal(notificationChannelForPriority(undefined), IMPORTANT_NOTIFICATION_CHANNEL);
  assert.equal(notificationChannelForPriority(null), IMPORTANT_NOTIFICATION_CHANNEL);
});

test('shouldRequestPermission evaluates permission status accurately', () => {
  assert.equal(shouldRequestPermission('granted'), false);
  assert.equal(shouldRequestPermission('denied'), false);
  assert.equal(shouldRequestPermission('undetermined'), true);
  assert.equal(shouldRequestPermission(null), true);
  assert.equal(shouldRequestPermission(undefined), true);
});

test('canRegisterPushToken requires granted permission and valid projectId', () => {
  assert.equal(canRegisterPushToken('granted', 'project-123'), true);
  assert.equal(canRegisterPushToken('granted', '  proj-456  '), true);
  assert.equal(canRegisterPushToken('denied', 'project-123'), false);
  assert.equal(canRegisterPushToken('granted', null), false);
  assert.equal(canRegisterPushToken('granted', ''), false);
  assert.equal(canRegisterPushToken('granted', '   '), false);
  assert.equal(canRegisterPushToken('undetermined', 'project-123'), false);
});

test('handleTokenDisableSafe handles token disable cleanly even on network failure', async () => {
  // 1. Success case
  let disabledToken: string | null = null;
  const ok = await handleTokenDisableSafe(async (t) => {
    disabledToken = t;
  }, 'mock-token-abc');
  assert.equal(ok, true);
  assert.equal(disabledToken, 'mock-token-abc');

  // 2. Null token case: should return true without calling disable function
  let calledWithNull = false;
  const nullOk = await handleTokenDisableSafe(async () => {
    calledWithNull = true;
  }, null);
  assert.equal(nullOk, true);
  assert.equal(calledWithNull, false);

  // 3. Network failure case: should catch error, call onError, and return false without throwing
  let errorCaptured: unknown = null;
  const failOk = await handleTokenDisableSafe(
    async () => {
      throw new Error('Network timeout');
    },
    'mock-token-xyz',
    (err) => {
      errorCaptured = err;
    }
  );
  assert.equal(failOk, false);
  assert.ok(errorCaptured instanceof Error);
  assert.equal((errorCaptured as Error).message, 'Network timeout');
});

test('inbox filter and unread count logic partitions notifications accurately', () => {
  const notifications = [
    { id: '1', title: 'Sale recorded', readAt: null },
    { id: '2', title: 'Payment received', readAt: '2026-09-02T10:00:00.000Z' },
    { id: '3', title: 'Low stock warning', readAt: null },
  ];

  const unreadOnly = notifications.filter((n) => !n.readAt);
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  assert.equal(unreadCount, 2);
  assert.equal(unreadOnly.length, 2);
  assert.equal(unreadOnly.map((n) => n.id).join(','), '1,3');

  // Mark item 1 as read
  const updated = notifications.map((n) => (n.id === '1' ? { ...n, readAt: new Date().toISOString() } : n));
  const newUnreadCount = updated.filter((n) => !n.readAt).length;
  assert.equal(newUnreadCount, 1);
});


test('isValidNotificationId accepts only UUID notification identities', () => {
  assert.equal(isValidNotificationId('11111111-1111-4111-8111-111111111111'), true);
  assert.equal(isValidNotificationId('not-a-uuid'), false);
  assert.equal(isValidNotificationId(null), false);
});

test('shouldRegisterPushToken avoids duplicate startup registration but refreshes stale registration', () => {
  const now = 2_000_000_000_000;
  const token = 'ExpoPushToken[current]';

  assert.equal(shouldRegisterPushToken({ token, storedToken: null, registeredAt: null, now }), true);
  assert.equal(shouldRegisterPushToken({ token, storedToken: 'ExpoPushToken[old]', registeredAt: String(now), now }), true);
  assert.equal(shouldRegisterPushToken({ token, storedToken: token, registeredAt: String(now - 1000), now }), false);
  assert.equal(shouldRegisterPushToken({
    token,
    storedToken: token,
    registeredAt: String(now - PUSH_TOKEN_REREGISTER_MS),
    now,
  }), true);
});
