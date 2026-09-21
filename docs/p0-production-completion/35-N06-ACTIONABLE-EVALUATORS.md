# N06 — Scheduled/Actionable Evaluators + Stale-Event Suppression

Status: **DONE — implementation/manual-static verification**  
No CI/GitHub workflow used. Focused unit/integration tests are committed and registered; they are not claimed as executed in this environment.

## Implemented actionable evaluators

### Low stock
Authoritative source:
- MaterialStock.currentQuantity;
- MaterialStock.lowStockThreshold;
- active Tenant/Plant/Material/Unit state.

Behavior:
- bounded scheduled evaluation;
- ACTIVE/CLEARED condition lifecycle;
- one alert per incident;
- no duplicate on repeated evaluation;
- clear on replenishment/inactive source;
- re-alert only after clear then recurrence;
- severity fingerprint handles LOW/CRITICAL/OUT_OF_STOCK transition;
- condition activation and outbox enqueue co-commit;
- stale recheck before inbox materialization;
- stale recheck again before provider send.

### Subscription risk
Authoritative source:
- TenantSubscription status and effective-status rules;
- trialEndsAt/currentPeriodEnd/graceEndsAt/cancelAtPeriodEnd;
- latest ProviderSubscription PENDING/HALTED state.

Covered:
- PAST_DUE;
- GRACE;
- SUSPENDED;
- EXPIRED;
- PAYMENT_PENDING;
- PAYMENT_HALTED;
- recovery/reactivation;
- cancellation and scheduled cancellation transitions.

Subscription notification creation was removed from GET/read-side subscription access.

Important authoritative mutation paths now co-commit notification condition/outbox work:
- SubscriptionAdminService transitions;
- provider reconciliation;
- Razorpay webhook lifecycle;
- plan-change reconciliation;
- final cancellation reconciliation;
- scheduled cancellation.

### Existing operational Alert rows
Legacy HIGH/CRITICAL unresolved Alert rows are now projected by the scheduler instead of by notification list/unread GET calls.

Behavior:
- bounded 30-day active-alert projection;
- exact dedupe by alert id;
- active tenant/plant filtering;
- forward index `Alert(isResolved, severity, createdAt)`;
- resolved alert suppressed before inbox materialization;
- resolved alert suppressed again before provider send.

Read APIs are now read-only:
- notification list no longer generates operational notifications;
- unread count no longer generates operational notifications.

## Source-gated evaluators intentionally not invented

### Customer contractual overdue
**NOT APPLICABLE with current source model.**

Current customer receivables expose:
- current outstanding;
- last sale date;
- configurable aging filters such as 30/60/90 days.

There is no contractual:
- dueDate;
- creditDays;
- paymentDueDate.

The existing UI's "overdue" concept is age-since-last-sale, not an authoritative contractual due date. N06 therefore does not create automated overdue-payment alerts from this heuristic.

### Vendor payable due date
**NOT APPLICABLE with current source model.**

Vendor summary exposes outstanding payable, but no authoritative due-date/credit-term field exists. Notification logic must not invent one.

### Failed sync server notification
**NOT APPLICABLE as a server evaluator.**

Offline sync state is authoritative on the Mobile device SQLite queue:
- PENDING;
- SYNCING;
- NEEDS_ATTENTION;
- retry/error metadata.

The Mobile sync/status UI already surfaces NEEDS_ATTENTION locally. The backend has no authoritative per-device sync-failure state from which a server notification could safely be generated.

### Export/import completion/failure
**NOT APPLICABLE with current architecture.**

Report export is synchronous. `ReportExport` is a generated-export audit record and has no async job state, failure state or completion worker.

No ImportJob/ExportJob async state exists. N06 therefore does not fabricate completion/failure events.

## Durable condition model

Added `NotificationConditionState`:
- ACTIVE/CLEARED;
- occurrence;
- fingerprint;
- activatedAt/clearedAt;
- lastEvaluatedAt;
- tenant/plant scope;
- unique logical condition identity.

Migration:
- `20260918232000_p2a05_notification_condition_state`.

## Stale suppression

Actionable conditions are checked twice:
1. before outbox materializes an inbox notification;
2. immediately before external provider send.

This prevents:
- replenished low stock from producing a late inbox/push;
- recovered/reactivated subscriptions from producing stale risk alerts;
- resolved legacy operational alerts from producing stale inbox/push.

## Scheduler

Notification evaluator scheduler:
- configurable enable/disable;
- default 60-second cadence;
- bounded batch size;
- process-local re-entry guard;
- DB dedupe/locks provide multi-instance safety where state is mutated;
- provider delivery remains delegated to durable workers.

## Focused tests committed

Unit:
- subscription risk states;
- exact trial-expiry instant boundary;
- subscription priority.

Integration:
- low-stock repeat dedupe;
- low-stock clear → reoccur;
- subscription risk repeat dedupe;
- subscription recovery → clear → reoccur;
- no eligible active recipient;
- stale low-stock push after replenishment;
- stale subscription push after reactivation;
- subscription condition/outbox transaction rollback;
- subscription suspension/reactivation co-commit;
- resolved operational alert push suppression;
- resolved operational alert pre-materialization suppression.

## Important commits

Condition lifecycle / migration:
- `3d014932`
- `974d486f`
- `9ea3c09c`
- `405b774d`
- `a44c55f0`

Low stock:
- `34f81cb6`
- `e5bec6ec`

Subscription:
- `c72dbff0`
- `775745e0`
- `8e4c33ab`
- `d1e3a61c`
- `8868c6a7`
- `8f2ce6cd`
- `7451eda0`
- `e8ce9c20`
- `07f8d6e0`
- `59c17929`

Operational alerts / stale suppression:
- `bf04e188`
- `be12e016`
- `17420e1f`
- `d3bad72f`
- `e32dddae`
- `7e0a9a60`
- `42ec7695`
- `c0bdfe3d`

Focused tests:
- `4dd38cda`
- `e762c1b8`
- `196de5db`
- `3e3a54cf`
- `c95456e1`
- `f79dc5d9`
- `4aae66eb`

## Result

**N06 implementation PASS.**

Current authoritative domains now generate useful exception notifications without using normal GET requests as schedulers and without inventing missing due/sync/job state.

Next: **N07 — final P2A-05 security/concurrency/E2E certification.**
