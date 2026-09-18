# INT-06 — Notifications Semantic Integration Audit

Status: **DONE**
Verification mode: manual BrickOps architect + backend/Web/mobile QA review. No CI/GitHub workflow used.

## What was reviewed

- consolidated Prisma schema/migration ordering;
- notification targeting;
- per-user notification repository;
- dedupe behavior;
- preference policy;
- device registration/disable lifecycle;
- SSE/Web notification flow;
- Mobile push registration/logout/deep links;
- explicit domain hooks;
- provider failure behavior;
- duplicate risk from generic audit bridge;
- existing notification unit tests.

## Defects found and fixed

### 1. Cross-plant over-targeting

Problem:
Plant-scoped targeting treated any active user with no active memberships as tenant-wide. That could send Plant B notifications to a non-Owner Manager/Accountant/Supervisor with no memberships.

Fix:
- `b6404263` — membership-less global scope is now Owner-only, matching current BrickOps plant-scope authority.
- `30ddce40` — targeting test updated for Owner-only global semantics.

### 2. Active push-token reassignment

Problem:
`ON CONFLICT(token)` could transfer an enabled device token to another authenticated account if the token value was supplied.

Fix:
- `6bcde436` — token may be refreshed for the same account or transferred only when the previous device row is disabled.
- `4c72909d` — active ownership conflicts return `NOTIFICATION_DEVICE_TOKEN_IN_USE`.

This still supports legitimate shared-device account switching after logout disables the previous binding.

### 3. Invalid notification pagination

Problem:
NaN query values could pass through `Math.max/Math.min` and reach raw-query LIMIT/OFFSET.

Fix:
- `202a8d10` — non-finite values fall back to page 1 / pageSize 20 and valid values are truncated/bounded.

### 4. Mobile inbox deep-link safety

Problem:
Push-tap navigation used the safe internal-path policy, but Notification Center item taps did not.

Fix:
- `28a50744` — Mobile inbox now uses `isSafeMobileNotificationPath` before routing.

### 5. Mandatory critical in-app policy

Problem:
A user preference could disable even URGENT in-app notifications, contradicting P2A-05.

Fix:
- `eab256ef` — URGENT in-app notifications always deliver.
- `348ead03` — policy coverage added.
Push remains opt-in.

## Provider/domain isolation review

All explicit business-domain hooks call `businessNotificationHooks`, whose `safePublish` catches notification failures.

The hook is invoked only after the authoritative repository/domain transaction returns successfully. Therefore:
- notification DB failure cannot roll back Sale/Payment/Production/Stock/Expense/Labour/Cashier domain commits;
- Expo transport failure is caught and logged by the provider adapter;
- invalid push tokens are disabled best-effort;
- provider availability is not core business truth.

The generic AuditRepository notification bridge remains **not registered**, preventing duplicate event generation beside explicit hooks.

## Dedupe/idempotency review

- stable event-specific dedupe keys are used for existing hooks;
- create/retry paths with `result.reused` avoid repeated publish calls where supported;
- DB unique `(tenantId, dedupeKey)` is the final notification materialization guard;
- one NotificationRecipient per notification/user is DB-unique.

## Web review

- SSE uses authenticated `fetch` with current bearer token;
- polling/focus refresh remains fallback;
- unread count is capped visually at 99+;
- current Phase-2 DashboardTopbar preserved.

Further reconnect/token-refresh UX hardening remains N02 work.

## Mobile review

- notification permission failure is non-blocking;
- token registration is optional;
- logout attempts server-side disable before local credential cleanup;
- failure to disable cannot block logout;
- push and inbox deep links use internal-path validation;
- Notification Center remains usable without push.

Further permission-prompt UX and push lifecycle certification remains N03 work.

## Intentionally remaining P2A-05 tasks

These are **not** hidden consolidation defects:
- N01: full schema/API/security certification;
- N02: Web reconnect/error/accessibility hardening;
- N03: Mobile push lifecycle certification;
- N04: durable NotificationOutbox;
- N05: NotificationDelivery + worker/retry/provider boundary;
- N06: scheduled actionable evaluators/cooldown/stale suppression;
- N07: final P2A-05 certification.

## Result

**PASS.**

The consolidated notification baseline is safe to carry forward to remaining P0 work.
