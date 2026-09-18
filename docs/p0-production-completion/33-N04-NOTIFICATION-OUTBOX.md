# N04 — Durable NotificationOutbox + Atomic Enqueue Boundary

Status: **DONE — implementation/manual-static verification**  
No CI/GitHub workflow used. Migration/application test execution remains N07/REL certification.

## Goal

Create a durable, transaction-aware notification event boundary so future provider delivery does not depend on synchronous best-effort calls after a domain transaction.

## Schema added

Prisma:
- \`NotificationOutboxStatus\`
  - PENDING
  - PROCESSING
  - COMPLETED
  - FAILED
- \`NotificationOutbox\`

Fields:
- id
- tenantId
- eventCode
- aggregateType
- aggregateId
- payload JSON
- status
- attempts
- availableAt
- processedAt
- dedupeKey
- createdAt
- updatedAt

Indexes:
- unique \`tenantId + dedupeKey\`;
- \`status + availableAt\`;
- \`tenantId + status + availableAt\`;
- \`tenantId + aggregateType + aggregateId\`.

Tenant FK is cascading only with Tenant deletion and does not touch financial/inventory history.

Commits:
- \`df4ea6cd\` — Prisma schema;
- \`3a635e85\` — forward migration \`20260918221500_p2a05_notification_outbox\`.

## Enqueue service

Added:
\`backend/src/modules/notifications/service/notification-outbox.service.ts\`

Features:
- usable with the global Prisma client or an existing \`Prisma.TransactionClient\`;
- tenant-scoped dedupe with \`INSERT ... ON CONFLICT ... RETURNING\`;
- duplicate concurrent enqueue returns the same durable row;
- caller may control \`availableAt\`;
- no provider invocation occurs here.

Commit:
- \`05254105\`.

## Payload/data-safety guards

Outbox payload is intentionally bounded metadata, not a second business-state snapshot.

Guarded:
- tenantId must be a valid UUID;
- eventCode max 120;
- aggregateType max 80;
- aggregateId max 160;
- dedupeKey max 200;
- payload max 16KB UTF-8;
- arrays/objects max 100 direct entries;
- non-finite numbers rejected;
- circular/non-JSON values rejected;
- secret/identity-like keys rejected recursively, including:
  - password/passcode;
  - OTP;
  - token;
  - secret;
  - authorization;
  - cookie;
  - API key;
  - tenantId / tenant_id.

The tenant identity belongs to the outbox row, not arbitrary payload JSON.

Hardening:
- \`3259dcb8\` — stable tenant UUID validation.

## Unit coverage

\`backend/tests/unit/notification-outbox.test.ts\`

Covers:
- valid bounded JSON payload;
- recursive secret rejection;
- recursive tenant-identity rejection;
- payload size limit;
- non-finite number rejection;
- empty/overlong fields;
- malformed tenant UUID.

Commits:
- \`354b1bf3\`;
- \`930cce38\`;
- \`13ee2594\`.

## Transaction/integration coverage

\`backend/tests/integration/notification-outbox.p2a05.integration.test.ts\`

Proves:

### Same transaction rollback
\`\`\`text
business/audit write
+ outbox enqueue
+ forced exception
→ neither row persists
\`\`\`

### Same transaction commit
\`\`\`text
business/audit write
+ outbox enqueue
COMMIT
→ both rows persist
\`\`\`

### Concurrent dedupe
Three concurrent enqueue calls with the same:
- tenantId;
- dedupeKey

return one durable outbox identity and create one row.

### Tenant-scoped uniqueness
The same dedupe key in another tenant creates a separate row and cannot overwrite the first tenant event.

### Payload tenant override rejected
Payload containing a nested alternate \`tenantId\` is rejected before SQL.

Commits:
- \`c60f7d5b\`;
- \`fd450997\`.

## Migration safety

The migration is additive:
- creates one enum;
- creates one table;
- creates indexes/FK;
- does not alter/drop existing Notification, Alert, Tenant, Sales, Payment, Ledger or Stock tables.

## Deliberate boundary

N04 does **not** yet route existing business hooks through the outbox.

Current legacy behavior remains:
\`\`\`text
domain transaction commits
→ safePublish()
→ persistent Notification
→ optional direct Expo push
\`\`\`

N05 will add:
- NotificationDelivery;
- provider abstractions;
- durable worker claim/retry;
- delivery history;
- provider isolation.

Only after that boundary exists should transactional hook adoption be switched safely. This avoids creating durable events with no production processor.

## Result

**N04 implementation PASS.**

Next: N05 NotificationDelivery + retry worker + provider boundary.
