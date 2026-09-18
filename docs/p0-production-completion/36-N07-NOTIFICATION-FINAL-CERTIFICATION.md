# N07 — P2A-05 Final Security / Concurrency / E2E Certification

Status: **VERIFYING — source/static audit PASS, executable gate pending local run**

No GitHub Actions/CI was created or used.

## Static/security certification completed

### API/security boundary
- all notification routes are behind JWT auth;
- list/unread/preferences/SSE/device/read APIs derive tenant/user from authenticated context;
- read/unread mutations are recipient scoped;
- cross-tenant/same-tenant BOLA coverage exists;
- inactive/deleted users and disabled devices are excluded from delivery targeting;
- SSE subscriptions are keyed to authenticated user identity;
- normal GET list/unread APIs are read-only.

### Durable delivery boundary
- business notification hooks enqueue to NotificationOutbox;
- configured external delivery runs only through NotificationDeliveryWorker;
- NotificationDelivery has bounded retry, terminal failure, stale cancellation and attempt history;
- disabled/unconfigured providers do not affect domain transaction success;
- destinations are masked in durable delivery history;
- worker/provider logs do not persist raw tokens/provider payloads/raw error objects.

### Concurrency/idempotency
- outbox unique logical event key per tenant;
- bounded SKIP LOCKED worker claims;
- stale PROCESSING recovery;
- condition lifecycle uses transactional advisory locking;
- condition activation + outbox co-commit for actionable states;
- subscription mutation paths co-commit condition/outbox work where critical;
- permanent delivery failures remain terminal with real attempt counts;
- Expo mixed/partial success no longer causes retries to already accepted devices.

### Stale suppression
Actionable events are revalidated:
1. before inbox materialization;
2. before provider delivery.

Covered:
- low stock after replenishment;
- subscription risk after recovery/reactivation;
- resolved operational Alert rows.

### E2E coverage committed
New N07 integration flow:
`low stock → evaluator → outbox → inbox → authenticated unread/list → read → unread count/list update`

File:
`backend/tests/integration/notification-e2e.p2a05.integration.test.ts`

Existing N05/N06 coverage also includes:
- provider temporary failure → retry → success;
- permanent failure terminal;
- disabled provider;
- concurrent worker claim;
- no eligible recipient;
- condition clear → reoccur;
- transaction rollback;
- stale provider suppression;
- pre-materialization stale suppression.

### Expo delivery integrity
Commit `7837880e` changes logical PUSH delivery semantics:
- if at least one device accepted a push, the logical user delivery is successful;
- later chunk/network failure does not schedule a retry that could duplicate already accepted devices;
- zero-acceptance provider failures retain transient/permanent classification.

Coverage:
`5986e3dc`.

### Legacy direct push helper
`ExpoPushService` remains as legacy source compatibility but:
- no current notification-module references exist;
- it is marked deprecated;
- raw error logging removed;
- active production provider path is NotificationDeliveryWorker + ExpoNotificationDeliveryProvider.

Commit:
`6bb158cd`.

## Branch synchronization check

At N07 audit:
- base: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`;
- integration branch was **ahead 351 / behind 0** before the latest N07 commits;
- no release-side commit had to be merged.

This must be rechecked immediately before final release certification.

## Migration chain

Notification migrations are forward-only and ordered:
1. `20260918160000_p2a05_notifications`
2. `20260918221500_p2a05_notification_outbox`
3. `20260918224500_p2a05_notification_delivery`
4. `20260918232000_p2a05_notification_condition_state`
5. `20260918235000_p2a05_operational_alert_evaluator_index`

No destructive notification migration was introduced.

## Mandatory local executable gate — PENDING

N07 cannot be marked DONE until these execute successfully on the exact current branch.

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

Focused notification checks may be run first:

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
Use a disposable/test PostgreSQL database, never production for the first execution:

```bash
npx prisma migrate deploy
npx prisma migrate status
```

Verify both:
- fresh database migration chain;
- upgrade from a current release/phase-2-shaped test database.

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

### Manual smoke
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

**Static/source status: PASS.**  
**Executable certification: PENDING.**

Therefore N07 remains **VERIFYING**, not DONE.

Once the local gate passes and exact output is recorded, update:
- N07 → DONE;
- P2A-05 → production-certified for integration branch.
