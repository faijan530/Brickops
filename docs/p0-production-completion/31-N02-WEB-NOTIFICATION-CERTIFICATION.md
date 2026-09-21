# N02 — Web Notification UX Certification

Status: **DONE — implementation/manual-static verification**  
No CI/GitHub workflow used. Production Web build/test execution remains N07/REL certification.

## Preserved real-data surfaces

- Dashboard notification bell;
- persistent notification center;
- preference page;
- real notification API;
- authenticated SSE;
- 60-second slow fallback refresh in the bell;
- focus refresh.

No hard-coded business notification data was introduced.

## Hardening completed

### Safe internal navigation

Added `safeNotificationWebPath()`.

Accepted:
- relative internal paths beginning with one `/`.

Rejected/fallback:
- protocol-relative `//...`;
- full external URLs;
- missing/non-string values.

Unsafe paths fall back to:
`/dashboard/notifications`.

Commit:
- `e6e2bb78`.

### Bounded SSE reconnect

The Web stream now:
- reconnects after clean disconnect;
- reconnects after failed response/network error;
- reads the latest auth token on every reconnect;
- uses bounded exponential backoff;
- cancels pending reconnect on component cleanup.

Persistent inbox and normal API remain authoritative; SSE is only a freshness channel.

Commit:
- `e6e2bb78`.

Pure helper coverage:
- `3315fa91`.

### Bell error/retry state

Bell refresh, mark-all and seen/read failures no longer become silent/unhandled promise failures.

The dropdown now:
- shows a concise error state;
- provides Retry;
- preserves the existing inbox state where possible.

Commit:
- `0ab8b689`.

### Mark-read-before-navigation

Bell notification rows are now accessible buttons.

On activation:
1. attempt/await read mutation;
2. update local unread state;
3. navigate to a validated internal path.

Navigation still occurs after a transient read failure so a notification cannot trap the user.

Commit:
- `0ab8b689`.

### Center refresh behavior

The full center now:
- updates unread count directly from `notification.count`;
- refreshes rows only for created/updated events;
- avoids the previous duplicate full refresh caused by one created+count pair;
- refreshes on window focus;
- uses non-blocking refresh for SSE/focus events;
- shows retryable API errors;
- awaits read mutation before navigation;
- validates the destination path.

Commit:
- `9859896e`.

### Preferences failure transparency

Preference initial-load and save failures now:
- show a visible error;
- provide Retry;
- restore the previous optimistic value on save failure.

Commit:
- `a2563f99`.

## Existing requirements confirmed

- unread badge visually caps at 99+;
- loading state;
- empty state;
- Mark all read;
- responsive bell width;
- focus refresh;
- keyboard-capable notification buttons;
- deep link only controls UI navigation; destination APIs remain server-authorized;
- push/in-app priority preferences use real API data.

## Multi-instance note

The current SSE broker is process-local.

This does not lose notification truth because:
- NotificationRecipient is persistent;
- bell has slow polling fallback;
- focus refresh exists;
- center can manually/automatically refresh.

Cross-instance instant fan-out is therefore a latency limitation, not an inbox correctness failure. Durable/provider worker architecture remains N04/N05; a distributed realtime bus is not required to complete N02 unless deployment topology later makes it necessary.

## Tests added

`frontend/src/services/api/notifications.test.ts` covers:
- safe internal path;
- external/protocol-relative rejection;
- bounded reconnect backoff.

Test source is committed but not claimed as executed in N02.

## Result

**N02 implementation PASS.**

Next: N03 Mobile notification center/push/deep-link certification.
