# N01 — Notification Schema/API Baseline Hardening

Status: **DONE — implementation/manual-static verification**  
No CI/GitHub workflow used. Focused tests were added/registered but are not claimed as executed in this task.

## Preserved baseline

- Notification / NotificationRecipient / NotificationPreference / NotificationDevice;
- additive migration `20260918160000_p2a05_notifications`;
- list/unread/read/unread/mark-all/seen;
- preferences;
- device register/disable;
- SSE;
- dedupe;
- role/plant targeting;
- mandatory URGENT in-app policy.

## Fixes completed

### Owner plant targeting

Fixed `buildNotificationRecipientWhere()` so:
- Owner remains tenant-wide for plant-targeted notifications regardless of UserPlant rows;
- non-Owners require active membership in the target plant;
- membership must be same tenant;
- non-Owner target plant must be active/non-deleted.

Commit:
- `76e7444e`

Targeting unit contract updated:
- `cffd02bd`.

### Stale mandatory-URGENT test

One old unit assertion incorrectly expected URGENT in-app notification to be suppressible.

Current policy is mandatory URGENT in-app, matching P2A-05.

Fixed:
- `55fc192c`.

### Request validation

Added explicit Zod request schemas for:
- list status/page/pageSize;
- notification UUID;
- preference category/priority/body;
- device platform/provider/token;
- device disable token;
- empty request endpoints.

Wired validators to all notification API routes.

Commits:
- `b02eb5c4`;
- `5cb996a5`.

This prevents malformed UUIDs reaching raw SQL `::uuid` casts and bounds list pagination to 50.

### Push device defense in depth

`listEnabledDevices()` now joins current User state and excludes:
- inactive users;
- deleted users;
- cross-tenant mismatches.

Commit:
- `bd7f4332`.

## Added focused coverage

Unit:
- request validation bounds;
- invalid UUID;
- category/priority;
- device input;
- Owner/non-Owner plant targeting;
- mandatory URGENT policy.

Commits:
- `b28221a2`;
- `cacc340c`.

Integration source:
- Owner tenant-wide plant notification despite partial memberships;
- Manager only on assigned plant;
- inactive recipient exclusion;
- cross-tenant exclusion;
- same-tenant notification-ID BOLA;
- cross-tenant notification-ID BOLA;
- repeated read/unread idempotency;
- malformed UUID validation;
- invalid status / pageSize validation;
- concurrent dedupe exactly once;
- mark-all read;
- 105+ unread exact counting;
- inactive-user enabled-device exclusion.

Commits:
- `e11a78bb`;
- `e870e3aa`;
- `317482e9`.

## Migration/index review

No new N01 migration was necessary.

Existing indexes support:
- tenant/user/read state;
- user/createdAt;
- tenant/plant/createdAt;
- dedupe uniqueness.

The existing notification migration remains additive for populated databases.

## Security result

Current in-app API writes are recipient-scoped by:
- authenticated tenantId;
- authenticated userId;
- notificationId.

A guessed notification ID owned by:
- another user in same tenant; or
- another tenant

returns not found rather than mutating that recipient row.

## Remaining ownership

N01 does not implement:
- Web UX/reconnect/error/deep-link certification → N02;
- Mobile push/tap/token certification → N03;
- durable outbox → N04;
- delivery history/provider retry → N05;
- scheduled/actionable evaluators → N06;
- executable final certification → N07.

## Result

**N01 implementation PASS.**

Full executable confirmation remains mandatory in N07/REL01/REL02.
