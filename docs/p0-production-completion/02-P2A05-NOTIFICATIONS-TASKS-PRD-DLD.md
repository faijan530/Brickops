# P2A-05 Notifications & Alerts — Small-Task PRD + DLD Catalog

Parent PRD: Confluence P2A-05 Notifications & Alerts.
Execution branch: `integration/p0-production-ready`.
Historical implementation source: `feature/p2a-05-notifications-alerts` (consolidated only through INT tasks; do not continue development there).

The existing implementation must be preserved and completed; do not rewrite it.

---

## N00 — Post-Consolidation Notification Baseline Audit

### PRD
Goal: inspect the notification implementation after INT-05/INT-06 and establish the exact remaining gap list on the current consolidated Phase-2 code.

### DLD
- verify notification models/migrations/routes are present;
- verify existing business hooks compile against current service contracts;
- verify Web bell/center/settings and Mobile notification/push surfaces remain present;
- compare the integrated implementation against the parent P2A-05 PRD;
- explicitly record PRESENT / PARTIAL / MISSING for outbox, delivery history, retry/provider isolation, dedupe, preferences, real-time, deep links and scheduled evaluators;
- make no broad redesign in this task.

### Verification
Run focused existing notification unit tests, Prisma validate/generate, backend type/build and focused Web/Mobile notification checks.

### DoD
Tracker contains an evidence-backed remaining-gap matrix. Subsequent N01–N07 tasks use the consolidated implementation rather than old branch assumptions.

### Commit
`docs(notifications): reconcile consolidated p2a-05 baseline`

---

## N01 — Notification Schema/API Baseline Hardening

### PRD
Goal: certify existing in-app notification primitives as production-safe.

Required existing behavior to preserve:
- notification list;
- unread count;
- mark read/unread;
- mark all read;
- mark seen;
- preferences;
- device registration/removal;
- SSE stream;
- role/plant targeting;
- dedupe.

### DLD
Review and harden:
- `Notification`;
- `NotificationRecipient`;
- `NotificationPreference`;
- `NotificationDevice`;
- migrations and indexes;
- notification repository/service/controller/routes;
- tenant/plant/user constraints;
- recipient lookup;
- dedupe uniqueness semantics.

Requirements:
- no cross-tenant notification ID access;
- plant-scoped notifications only reach authorized users;
- deactivated users/devices are excluded;
- unread count query remains indexed/bounded;
- invalid UUIDs return stable validation errors;
- preference changes cannot disable mandatory critical in-app policy if policy marks it mandatory;
- migration remains safe for populated DB.

### Tests
Add focused integration tests for:
- tenant BOLA;
- plant scope;
- read/unread idempotency;
- mark all read;
- dedupe concurrency;
- deactivated recipient;
- 100+ unread count performance shape.

### Commit
Prefer schema/test and service commits separately.

### DoD
All existing in-app APIs are certified and regression-safe.

---

## N02 — Web Notification UX Certification

### PRD
Goal: production-ready web bell + center + preferences without hard-coded business data.

### DLD
Review/harden:
- `NotificationBell`;
- notification center page;
- settings page;
- notification API client;
- SSE subscription/reconnect;
- fallback refresh behavior.

Required UX:
- unread badge capped visually at 99+;
- loading/empty/error states;
- Mark all read;
- click marks read then navigates;
- deep link only routes to UI; server remains authorization authority;
- responsive mobile-width web behavior;
- no duplicate polling storm when SSE works;
- reconnect/focus refresh;
- accessible labels/keyboard behavior.

### Tests
Focused component/service tests where existing harness supports them, plus production web build.

### Commit
`feat(notifications): certify web notification experience`

### DoD
Web notifications are usable and stable with real API data.

---

## N03 — Mobile Notification Center, Push & Deep-Link Certification

### PRD
Goal: production-ready mobile notification experience.

### DLD
Review/harden:
- notification screen;
- API client;
- push permission gate;
- device token registration;
- Expo push handling;
- foreground/background/tap behavior;
- logout token/device cleanup;
- deep-link routing.

Rules:
- permission denial must not block app usage;
- stale/invalid push tokens are disabled safely;
- notification content must avoid unnecessary sensitive financial details;
- deep links must fail safely if record no longer exists or user lacks access;
- list/read functionality works without push enabled;
- avoid registering duplicate tokens repeatedly.

### Tests
- permission denied;
- token registration;
- invalid token;
- mark read;
- mark all;
- deep link;
- logout cleanup;
- mobile type/test suite.

### Commit
`feat(notifications): certify mobile notification and push flow`

### DoD
Mobile in-app notifications work independently of push and push adds value without breaking core usage.

---

## N04 — Durable NotificationOutbox + Enqueue Boundary

### PRD
Goal: core business transactions must never call external notification providers synchronously.

### DLD
Add a forward migration and Prisma model:
`NotificationOutbox`
with:
- id;
- tenantId;
- eventCode;
- aggregateType;
- aggregateId;
- payload JSON;
- status PENDING/PROCESSING/COMPLETED/FAILED;
- attempts;
- availableAt;
- createdAt;
- processedAt;
- stable event identity/dedupe key.

Add a small enqueue service usable from a DB transaction.

Rules:
- no provider secret in payload;
- no large arbitrary snapshots;
- same logical domain operation creates at most one outbox event;
- core transaction and outbox event commit atomically when notification delivery is required;
- provider processing happens after commit.

Do not yet implement all provider sending in this task.

### Tests
- transaction rollback removes outbox event;
- successful business tx + enqueue commits both;
- duplicate event identity remains exactly once;
- cross-tenant data not accepted.

### Commits
1. migration/schema;
2. enqueue service/tests.

### DoD
Durable enqueue boundary exists and can be adopted by later hooks.

---

## N05 — NotificationDelivery + Retry Worker + Provider Boundary

### PRD
Goal: external delivery has observable history, bounded retry and provider isolation.

### DLD
Add `NotificationDelivery` with:
- tenantId;
- notification/outbox reference;
- userId;
- channel;
- masked destination;
- templateCode/locale;
- status PENDING/PROCESSING/SENT/DELIVERED/FAILED/CANCELLED;
- provider/providerMessageId;
- attemptCount;
- nextAttemptAt;
- lastErrorCode;
- timestamps.

Create provider interfaces:
- Push;
- Email;
- SMS;
- WhatsApp.

Only configured providers are active. Missing providers must not break in-app notifications.

Worker requirements:
- claim bounded batches safely;
- retry transient failures only;
- bounded exponential/backoff policy;
- permanent invalid destination stops retry;
- crash/retry is idempotent as far as provider contract permits;
- stale delivery can be cancelled before send;
- logs contain IDs/error codes, not secrets/full sensitive content.

Existing Expo push may be adapted behind this boundary.

### Tests
- success;
- temporary failure → retry → success;
- permanent failure;
- disabled provider;
- concurrent workers do not double-claim;
- stale event cancellation.

### DoD
External channel failure cannot corrupt/rollback core domain state and delivery history is inspectable.

---

## N06 — Scheduled/Actionable Evaluators and Stale-Event Suppression

### PRD
Goal: generate useful exceptions, not transaction spam.

### DLD
Implement only triggers whose source modules exist.

Required evaluators/hooks:
- low stock;
- overdue customer due;
- vendor payable due where authoritative due dates/data exist;
- subscription renewal/payment/suspension/reactivation;
- failed sync requiring intervention where source status exists;
- export/import completion/failure where those async states exist.

Rules:
- do not invent missing source state;
- scheduled evaluations are bounded/indexed;
- stable dedupe keys;
- resolved condition may re-alert only after condition clears then reoccurs;
- queued notification must re-check/suppress if no longer relevant when policy requires;
- timezone-aware due evaluation;
- no full-table scan on normal web request.

Routine successful saves should remain toast-only unless specifically important.

### Tests
- repeated evaluator does not duplicate;
- condition clears/reoccurs;
- stale subscription suspension event suppressed after reactivation;
- timezone boundary;
- no eligible recipient.

### DoD
Actionable event coverage meets current available domains without notification noise.

---

## N07 — P2A-05 Final Certification

### PRD
Goal: prove P2A-05 production-ready before merge.

### DLD / verification matrix
Run:
- unit policy/targeting/dedupe/retry tests;
- integration API and tenant/plant security tests;
- provider outage tests;
- worker concurrency tests;
- web build/tests;
- mobile tests/type checks;
- backend production build/type;
- real DB migration validation;
- required E2E:

```text
Create actionable condition
→ alert/notification created
→ correct user sees unread
→ user opens deep link
→ marks/read/resolves as permitted
→ counts update
```

and:

```text
Domain transaction
→ outbox
→ temporary provider failure
→ retry
→ success
→ one logical delivery history
```

### Exit criteria
- no open P0 defects;
- tracker evidence complete;
- branch synchronized with release;
- remain on `integration/p0-production-ready`; record certification evidence for final combined release;
- no direct master merge.

### Commit
`test(notifications): certify p2a-05 production readiness`
then tracker evidence commit.
