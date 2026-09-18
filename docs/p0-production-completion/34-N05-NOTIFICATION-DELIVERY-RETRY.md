# N05 — NotificationDelivery + Retry Worker + Provider Boundary

Status: **DONE — implementation/manual-static verification**  
No CI/GitHub workflow used. Focused tests are committed/registered but are not claimed as executed in N05.

## Durable delivery history

Added `NotificationDelivery` with:
- tenantId;
- outboxId;
- notificationId;
- nullable userId preserving history after user deletion;
- channel;
- masked destination;
- template/locale;
- status;
- provider/providerMessageId;
- real attemptCount;
- next/last attempt timestamps;
- lastErrorCode;
- sent/delivered/failed/cancelled timestamps.

Migration:
`20260918224500_p2a05_notification_delivery`

The migration is additive and also adds `NotificationOutbox.lastErrorCode`.

## Provider boundary

Added interfaces/adapters for:
- PUSH;
- EMAIL;
- SMS;
- WHATSAPP.

Current configured provider:
- Expo PUSH.

Email/SMS/WhatsApp remain explicit disabled providers and therefore cannot silently pretend delivery.

Durable Expo provider preserves N03 financial lock-screen masking.

## Worker architecture

Two DB-backed bounded workers:

### Outbox processor
- bounded batch claim;
- `FOR UPDATE SKIP LOCKED`;
- stale PROCESSING recovery;
- bounded retry;
- validated envelope;
- idempotent notification materialization;
- idempotent delivery-row creation.

### Delivery worker
- bounded claim;
- `SKIP LOCKED`;
- retry transient provider failure only;
- permanent failure terminal;
- stale-event cancellation hook;
- provider mismatch/configuration protection;
- destination resolution at send time;
- invalid push-token cleanup;
- one bad row cannot abort the whole batch.

Scheduler follows the existing BrickOps in-process worker style:
- configurable interval;
- configurable bounded batch;
- process-local re-entry guard;
- DB row locks provide multi-instance claim safety;
- event enqueue can wake the process-local worker;
- periodic loop remains the durable fallback.

## Attempt-history correction

Permanent provider failure originally used a fake max-attempt value only to prevent re-claim.

Corrected:
- permanent FAILED row keeps the real attemptCount;
- terminal FAILED rows use `nextAttemptAt = null`;
- only FAILED rows with a non-null due retry timestamp are claimable.

Commits:
- `2bdadb71`;
- `bf895c67`;
- `57d1ce42`.

## Retry-aware notification materialization

Notification persistence now distinguishes:
- first logical creation;
- dedupe recovery.

Outbox retry can:
- recover the existing Notification identity;
- repair missing recipient rows idempotently;
- avoid duplicate realtime frames/push.

Legacy public `publish()` retains existing idempotent semantics.

## Business hook adoption

Existing `businessNotificationHooks` now enqueue into NotificationOutbox rather than synchronously calling Expo/provider delivery.

Commit:
- `031fcf17`.

A process-local wake signal provides prompt handling without making the domain request wait for provider I/O.

Important remaining blocker:
- most current business hooks are still invoked **after** their authoritative domain transaction returns;
- therefore the durable pipeline begins at enqueue, but domain-row + outbox-row atomic co-commit is not yet universal.

This is explicitly carried to N06/N07 and must be closed before final P2A-05 certification.

## History/privacy hardening

- delivery provider identity is not overwritten on outbox replay;
- user hard delete does not cascade-delete delivery history;
- destinations are stored masked only;
- raw provider/business error objects are not logged by notification workers;
- logs contain bounded IDs/error names/codes;
- unused historical audit→direct-publish bridge removed.

Key commits:
- `80ab7a85` — delivery repository;
- `03c7d2cf` — outbox processor;
- `2fce17f0` — delivery worker;
- `14e6d291` — remove unused direct-publish bridge;
- `20fdf066`, `5a9bf4a7`, `e9a111f4` — log privacy.

## Focused coverage committed

Unit:
- destination masking;
- provider disabled behavior;
- delivery retry backoff;
- outbox retry backoff.

Integration:
- push success;
- temporary failure → scheduled retry → success;
- permanent failure terminal with real attempt count;
- disabled provider cancellation;
- stale policy cancellation;
- concurrent workers cannot double-claim;
- outbox materialization creates one delivery row;
- current business hook enqueues outbox before inbox materialization.

## Source consistency

Final N05 scan:
- new repositories/providers/workers/hooks/tests inspected;
- connector template-literal artifacts: **0 remaining**.

## Result

**N05 implementation PASS.**

External provider failure can no longer roll back/corrupt core domain state and durable delivery history exists.

Next: **N06 — Scheduled/Actionable Evaluators + stale-event suppression + remaining transactional hook reconciliation.**
