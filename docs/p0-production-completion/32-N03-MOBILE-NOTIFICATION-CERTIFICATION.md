# N03 — Mobile Notification Center, Push & Deep-Link Certification

Status: **DONE — implementation/manual-static verification**  
No CI/GitHub workflow used. Mobile type/test/device execution remains N07/REL certification.

## Existing Mobile foundation preserved

- persistent in-app notification center;
- all/unread filters;
- mark read / mark all;
- Expo notification permission/token flow;
- Android channels;
- foreground display policy;
- background/tap response listener;
- logout token disable;
- safe internal navigation;
- in-app usage independent from push permission.

## Hardening completed

### Error vs empty-state correctness

Mobile center now:
- shows load/action failure explicitly;
- provides Retry;
- does not show “No notifications” on initial load failure;
- catches mark-all/read failures;
- still permits safe navigation after an in-center read attempt.

Commits:
- `7162083a`;
- `69a5768f`.

### Push tap bound to current authenticated inbox

Push payload navigation now requires:
- safe supported mobile path;
- valid notification UUID;
- successful `markRead(notificationId)` for the current authenticated user.

If a stale push from a previous account remains on the device and the notification is not in the new user's inbox, navigation is suppressed.

Commit:
- `08e9c07b`.

### Duplicate token registration throttling

Added local registration metadata:
- stored Expo token;
- last successful backend-registration timestamp;
- 24-hour refresh window.

Same token is not POSTed on every app startup, while:
- changed token registers immediately;
- missing/invalid registration timestamp registers;
- stale registration refreshes after the bounded window.

Logout removes token and registration timestamp even if backend disable fails.

Commits:
- `bc179020`;
- `08e9c07b`;
- `a287035b`.

### Permission denial UX

Push permission is requested only when state is undetermined/missing.

A denied permission:
- does not block BrickOps;
- is not re-requested on every operational app startup.

Commits:
- `9ed63241`;
- `725bfc11`.

### Deep-link allowlist

Mobile notification paths are now limited to actual supported notification destinations:

Static:
- /notifications
- /action-centre
- /inventory
- /production
- /expenses
- /labour
- /cashier
- /more

Entity routes:
- /sales/:uuid
- /customers/:uuid
- /vendors/:uuid

External, protocol-relative, unknown and malformed entity paths fail closed.

Commits:
- `1e376e5b`;
- `d19c3889`.

### Lock-screen financial privacy

Persistent in-app notification content remains detailed for authenticated users.

Expo push lock-screen body for FINANCE category is now generic:
> Open BrickOps to view this financial update.

Amounts/details are not sent as the visible push body.

Commits:
- `66d825f7`;
- `aa9b3f0c`;
- `b93810e3`.

## Existing logout safety confirmed

`logoutCurrentAccount()`:
1. attempts push-device disable;
2. never lets push cleanup block logout;
3. clears secure session/access state;
4. clears local push registration metadata via unregister flow.

## Focused coverage updated

Mobile notification tests now cover:
- supported/unsupported deep-link paths;
- UUID notification identity;
- permission policy including denied state;
- push token prerequisites;
- registration throttling / 24h refresh;
- safe token disable under network failure;
- priority channels;
- inbox/unread logic.

Test source is registered in `mobile test:core` but not claimed as executed here.

Backend unit coverage also proves FINANCE push body masking.

## Provider limitation carried to N05

Expo push is still a direct best-effort provider call with no durable NotificationDelivery/retry history.

N03 does not hide or solve that architectural gap; N04/N05 own it.

## Result

**N03 implementation PASS.**

Next: N04 NotificationOutbox + atomic enqueue boundary.
