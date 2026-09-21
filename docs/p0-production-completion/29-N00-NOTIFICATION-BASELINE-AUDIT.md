# N00 — Post-Consolidation Notification Baseline Audit

Status: **DONE**  
Verification mode: manual/static source/schema/Web/Mobile review. No CI/GitHub workflow used. No build/test command is claimed as executed in this task.

## Goal

Reconcile the current consolidated Notifications implementation against P2A-05 so N01–N07 operate from current code rather than the stale historical branch.

## Baseline matrix

| Capability | Status | Current evidence | Remaining owner |
|---|---|---|---|
| Notification schema | PRESENT | Notification / Recipient / Preference / Device + forward migration | N01 certification |
| List + pagination | PRESENT | GET /notifications, bounded page/pageSize service | N01 |
| Unread count | PRESENT | indexed recipient query | N01 |
| Read / unread | PRESENT | per-user + tenant scoped updates | N01 |
| Mark all read / seen | PRESENT | user+tenant scoped bulk updates | N01 |
| Preferences | PRESENT | category preferences, priority threshold | N01/N02 |
| Mandatory URGENT in-app | PRESENT | policy overrides in-app opt-out for URGENT | N01 |
| Device register/disable | PRESENT | token conflict protection; own token disable | N01/N03 |
| Role targeting | PRESENT | role and involved-user targeting | N01 |
| Plant targeting | PARTIAL | active membership targeting exists; Owner all-plant rule is wrong when Owner has memberships | N01 |
| Dedupe | PRESENT | tenant+dedupeKey unique index + ON CONFLICT | N01 |
| In-app real-time | PARTIAL | authenticated SSE stream + 60s Web fallback; broker is process-local | N02 |
| Deep links | PRESENT/PARTIAL | Web/mobile paths stored; mobile safe-path policy; final source authorization still authoritative | N02/N03 |
| Web bell | PRESENT | unread 99+, loading, mark read/all, focus+poll+SSE | N02 |
| Web center | PRESENT | all/unread, empty/loading, real API | N02 |
| Web preferences | PRESENT | in-app/push/priority controls | N02 |
| Mobile center | PRESENT | all/unread, mark all/read, safe navigation | N03 |
| Push permission | PRESENT | denial does not block app | N03 |
| Expo token lifecycle | PRESENT/PARTIAL | register, refresh-listener, logout disable | N03 |
| Expo push provider | PARTIAL | direct best-effort provider call only | N05 |
| Business hooks | PRESENT/PARTIAL | key sales/payment/stock/production/staff/subscription hooks exist | N06 coverage audit |
| NotificationOutbox | MISSING | no model/migration/enqueue transaction boundary | N04 |
| NotificationDelivery history | MISSING | no durable channel delivery rows | N05 |
| Retry worker | MISSING | provider failures only log/return | N05 |
| Email provider | MISSING | preference field only | N05 |
| SMS provider | MISSING | preference field only | N05 |
| WhatsApp provider delivery | MISSING/OPTIONAL | native user-triggered sharing is separate P2C-02; no automated provider boundary | N05 |
| Scheduled low-stock evaluator | MISSING | no durable scheduled evaluator found | N06 |
| Scheduled overdue customer due | MISSING | no evaluator found | N06 |
| Vendor due evaluator | SOURCE-DEPENDENT | only implement where authoritative due-date semantics exist | N06 |
| Subscription stale-event suppression | PARTIAL | transaction/status hooks exist; no outbox-time stale recheck | N06 |
| Failed sync evaluator | SOURCE-DEPENDENT/MISSING | only where authoritative intervention state exists | N06 |
| Export/import completion evaluator | SOURCE-DEPENDENT/MISSING | only for real async states | N06 |
| Full security/concurrency/E2E certification | MISSING | focused test source exists but final executable certification not yet performed | N07 |

## Existing baseline strengths

### In-app persistence

Notification and NotificationRecipient are persistent DB records. Inbox state does not depend on SSE/push availability.

### Financial transaction isolation

Business hooks call `safePublish`, which catches notification failures. A notification/provider outage therefore does not roll back or falsely fail an already-completed Sale/Payment/Purchase/Production/Expense transaction.

This is safe for the current baseline, but not durable: an event can be lost after the domain transaction commits. N04 solves that gap.

### Dedupe

`Notification(tenantId, dedupeKey)` is unique. Repository creation uses `ON CONFLICT ... DO NOTHING`, so duplicate logical events can be treated idempotently.

### Critical in-app policy

URGENT notifications cannot be suppressed by normal in-app preference settings.

### Device ownership

An active token cannot silently move to another active account. Disabled tokens may be reclaimed, supporting logout/account-switch on the same device.

## Defects/gaps explicitly handed to N01

### 1. Owner plant targeting incorrectly depends on memberships

Current `buildNotificationRecipientWhere()` permits an Owner for a plant-targeted event when:
- they have that plant membership; or
- they are Owner and have **no** active memberships.

This repeats the earlier shared-scope defect. P2C-12 authority requires Owner tenant-wide scope regardless of UserPlant rows.

Required N01 fix:
- Owner always qualifies for own-tenant plant-targeted notification audience;
- non-Owners require active membership to that plant;
- ensure plant/user are active/non-deleted as relevant.

### 2. Notification routes lack request validators

Current routes rely on controller/service normalization. A malformed notification UUID reaches raw SQL with `::uuid` cast and may surface a database error instead of stable validation response.

Required N01:
- explicit schemas for list/query, notification IDs, preferences, device register/disable;
- bounded page/pageSize;
- stable invalid UUID/body errors.

### 3. N01 must prove BOLA and idempotency, not merely assume them

Repository WHERE clauses include tenantId+userId for inbox mutations, which is a good baseline, but N01 still needs focused integration coverage for:
- cross-tenant guessed notification ID;
- another user in same tenant;
- repeated read/unread;
- mark-all;
- dedupe concurrency;
- inactive recipient;
- large unread count shape.

## N02 observations

Web already includes:
- 99+ badge;
- authenticated fetch-based SSE;
- 60-second fallback refresh;
- focus refresh;
- loading/empty states;
- mark-all;
- responsive dropdown width.

N02 should focus on:
- reconnect behavior after stream termination;
- error states;
- avoiding duplicate refresh storms;
- keyboard/focus accessibility;
- safe navigation behavior.

The current SSE broker is process-local. The persistent inbox + polling fallback prevents correctness loss, but multi-instance instant delivery is not guaranteed. N02/N05 should preserve this distinction.

## N03 observations

Mobile already includes:
- notification center;
- read/mark-all;
- safe relative-path deep-link gate;
- permission-denial-safe startup;
- Expo token registration;
- token refresh listener;
- logout token disable;
- foreground handling and Android priority channels.

N03 should certify:
- token registration dedupe/retry;
- invalid token cleanup;
- deep-link failures;
- logout/account switch;
- foreground/background/tap flows.

## N04/N05 production reliability gap

The largest architectural gap is deliberate and clear:

```text
domain transaction commits
→ safePublish()
→ Notification row / direct push attempt
```

If the process/provider fails after the domain commit but before persistent notification creation/delivery, the notification event can be lost.

Target:
```text
domain transaction
  + NotificationOutbox enqueue
COMMIT
→ worker
→ Notification / NotificationDelivery
→ provider retry
```

N04/N05 own this. Do not rebuild the existing inbox.

## N06 noise/actionability gap

Current hooks cover several transaction events. P2A-05 additionally requires actionable exception evaluation where source truth exists.

N06 must avoid inventing source states and must not turn every successful save into persistent noise.

## Result

**N00 PASS.**

The consolidated Notifications implementation is reusable. Do not re-merge the historical notification branch.

Execution order remains:
`N01 → N02 → N03 → N04 → N05 → N06 → N07`.
