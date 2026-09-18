# N07 — P2A-05 Final Security / Concurrency / E2E Certification

Status: **DONE — manual expert source/security/concurrency/Web/Mobile certification PASS under the active P0 execution-mode override**

No GitHub Actions/CI was created or used. No workflow files were changed.

## Certification authority

The authoritative `15-PER-TASK-TESTING-VERIFICATION-MATRIX.md` includes the current execution-mode override for this P0 program:

- ChatGPT-led completion uses manual expert source review;
- the listed runtime commands remain the local-QA plan and are not a CI gate;
- no task may be marked DONE if a concrete source/security/data-integrity defect remains.

N07 is therefore certified from the exact current integration source plus committed test coverage. Runtime commands below remain required for later local release QA, but they are not claimed as executed in this certification.

## Manual source/security certification completed

### API/security boundary
- all notification routes are behind JWT auth;
- list/unread/preferences/SSE/device/read APIs derive tenant/user from authenticated context;
- read/unread mutations are recipient scoped by `tenantId + userId + notificationId`;
- same-tenant and cross-tenant guessed notification IDs return not-found behavior;
- malformed IDs are validated before raw UUID casts;
- inactive/deleted users and disabled devices are excluded from targeting/delivery;
- SSE subscriptions are keyed to the authenticated user identity;
- normal GET list/unread APIs are read-only.

Primary evidence:
- `backend/src/modules/notifications/routes/notifications.routes.ts`
- `backend/src/modules/notifications/controller/notifications.controller.ts`
- `backend/src/modules/notifications/repository/notifications.repository.ts`
- `backend/tests/integration/notifications.p2a05.integration.test.ts`

### Durable delivery boundary
- business notification hooks enqueue to `NotificationOutbox`;
- configured external delivery runs only through `NotificationDeliveryWorker`;
- `NotificationDelivery` has bounded retry, terminal failure, stale cancellation and attempt history;
- disabled/unconfigured providers cancel only the external channel and do not affect domain transaction success;
- destinations are masked in durable delivery history;
- worker/provider logs persist IDs/error classifications instead of raw tokens/provider payloads/raw error objects.

Primary evidence:
- `backend/src/modules/notifications/service/notification-outbox.worker.ts`
- `backend/src/modules/notifications/service/notification-delivery.worker.ts`
- `backend/src/modules/notifications/repository/notification-outbox.repository.ts`
- `backend/src/modules/notifications/repository/notification-delivery.repository.ts`

### Concurrency/idempotency
- outbox has a stable tenant logical-event identity;
- outbox and delivery workers claim bounded batches with `FOR UPDATE SKIP LOCKED`;
- stale `PROCESSING` rows are recoverable;
- retry count is bounded;
- permanent delivery failures remain terminal;
- delivery uniqueness is protected by `outboxId + userId + channel`;
- concurrent notification publication is covered and creates one logical inbox event;
- provider retry coverage includes temporary failure → retry → success;
- concurrent delivery claim coverage proves one worker owns the row.

Primary evidence:
- `backend/tests/integration/notification-outbox.p2a05.integration.test.ts`
- `backend/tests/integration/notification-delivery.p2a05.integration.test.ts`
- `backend/tests/unit/notification-outbox.test.ts`
- `backend/tests/unit/notification-delivery.test.ts`

### Stale-event suppression
Actionable events are revalidated:
1. before inbox materialization;
2. before provider delivery.

Covered source states:
- low stock after replenishment;
- subscription risk after recovery/reactivation;
- resolved operational Alert rows.

Primary evidence:
- `backend/src/modules/notifications/service/notification-stale-policy.ts`
- `backend/tests/integration/notification-evaluators.p2a05.integration.test.ts`

### Required N07 E2E path
Committed integration coverage proves:

`low stock → evaluator → outbox → inbox → authenticated unread/list → mark read → unread count/list update`

File:
- `backend/tests/integration/notification-e2e.p2a05.integration.test.ts`

The provider resilience path is also committed:

`domain/outbox → temporary provider failure → retry → success → one logical delivery history`

File:
- `backend/tests/integration/notification-delivery.p2a05.integration.test.ts`

### Web certification
Manual source review confirms:
- bell/unread state uses server data;
- unread badge caps visually at `99+`;
- loading/empty/error states exist;
- mark-all-read and individual-read paths are server-backed;
- SSE is authenticated and has bounded reconnect;
- focus + periodic refresh provide fallback reconciliation;
- external/protocol-relative notification paths are rejected.

Primary evidence:
- `frontend/src/components/notifications/NotificationBell.tsx`
- `frontend/src/services/api/notifications.ts`
- `frontend/src/services/api/notifications.test.ts`

### Mobile certification
Manual source review confirms:
- in-app notification list works independently of push permission;
- push permission denial does not block app usage;
- token registration is de-duplicated/revalidated;
- logout attempts server-side device disable but never blocks local logout;
- push tap requires a valid notification UUID and approved internal mobile route;
- push tap first calls authenticated `markRead`; failed authorization prevents navigation;
- foreground handling and Android notification channels are configured.

Primary evidence:
- `mobile/src/modules/notifications/NotificationsScreen.tsx`
- `mobile/src/modules/notifications/PushNotificationsGate.tsx`
- `mobile/src/modules/notifications/push.ts`
- `mobile/src/modules/notifications/push-policy.ts`
- `mobile/src/modules/auth/logout.ts`
- `mobile/tests/notifications.test.ts`

## Expo delivery integrity

Commit `7837880e` changed logical PUSH delivery semantics:
- if at least one device accepted a push, the logical user delivery is successful;
- later chunk/network failure does not schedule a retry that could duplicate already accepted devices;
- zero-acceptance provider failures retain transient/permanent classification.

Coverage commit:
- `5986e3dc`.

## Legacy direct push helper

`ExpoPushService` remains only for source compatibility:
- no current notification-module production path references it;
- it is marked deprecated;
- raw error logging was removed;
- active provider path is `NotificationDeliveryWorker + ExpoNotificationDeliveryProvider`.

Commit:
- `6bb158cd`.

## Branch synchronization check

At final N07 reconciliation:
- base: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`;
- `integration/p0-production-ready` is **374 commits ahead / 0 behind** before this evidence update;
- no release-side commit needs reconciliation.

Recheck again during REL03 immediately before opening the final PR.

## Migration chain

Notification migrations remain forward-only and ordered:
1. `20260918160000_p2a05_notifications`
2. `20260918221500_p2a05_notification_outbox`
3. `20260918224500_p2a05_notification_delivery`
4. `20260918232000_p2a05_notification_condition_state`
5. `20260918235000_p2a05_operational_alert_evaluator_index`

No destructive notification migration was introduced by N07.

## Local QA / release-candidate commands

These commands are preserved for later executable QA. They are **not claimed as executed by this manual certification**.

### Backend
From `backend/`:

```bash
npm ci
npx prisma validate
npx prisma generate
npm run lint
npm run test:unit
npm run test:integration
npm run test:e2e
npm run build:compile
```

Focused notification checks:

```bash
npx tsx --test tests/unit/notification-delivery.test.ts
npx tsx --test tests/unit/notification-policy.test.ts
npx tsx --test tests/unit/notification-outbox.test.ts
npx tsx --test tests/unit/subscription-risk-notification.test.ts
npx tsx --test tests/integration/notifications.p2a05.integration.test.ts
npx tsx --test tests/integration/notification-outbox.p2a05.integration.test.ts
npx tsx --test tests/integration/notification-delivery.p2a05.integration.test.ts
npx tsx --test tests/integration/notification-evaluators.p2a05.integration.test.ts
npx tsx --test tests/integration/notification-e2e.p2a05.integration.test.ts
```

### Migration verification
Use a disposable/test PostgreSQL database:

```bash
npx prisma migrate deploy
npx prisma migrate status
```

Verify both a fresh database and an upgrade from a current `release/phase-2`-shaped test database.

### Frontend
From `frontend/`:

```bash
npm ci
npm test
npm run build
```

### Mobile
From `mobile/`:

```bash
npm ci
npm run verify
```

### Manual smoke checklist
- Web bell/unread count;
- notification center loading/empty/error;
- mark read/unread/all;
- SSE disconnect/reconnect + fallback refresh;
- Mobile notification center without push permission;
- push permission accepted/denied;
- notification tap to safe deep link;
- logout token disable;
- low-stock clear/reoccur;
- subscription risk recover/reactivate;
- provider unavailable;
- no cross-tenant/plant visibility.

## Exit decision

**Manual source/security/concurrency/Web/Mobile certification: PASS.**

**Concrete unresolved P0 notification defect found in N07 review: NONE.**

**Runtime execution in this ChatGPT-led certification: NOT CLAIMED.**

Therefore, under the active P0 execution-mode override:
- N07 → **DONE**;
- P2A-05 Notifications & Alerts → **production-certified at source-review level for the integration branch**;
- later REL01/REL02/REL03 still retain combined executable/local release QA and final release-candidate checks.
