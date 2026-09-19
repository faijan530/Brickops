# D04 — Production Reversal Engine Certification

Status: **DONE — atomic reversal implementation + static integrity review PASS; focused integration coverage committed**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Result

BrickOps now has an explicit immutable Production reversal:

`POST /api/v1/productions/:id/reverse`

Body:
- required reason;
- required idempotencyKey.

Roles:
- Owner;
- Manager.

Supervisor cannot reverse.

## State

Production now has:
- status POSTED / REVERSED;
- reversalReason;
- reversalIdempotencyKey;
- reversedAt;
- reversedBy.

Posted Production is never hard-deleted or silently edited.

## Atomic compensation

One PostgreSQL transaction:
1. locks Production using advisory + row lock;
2. validates tenant/Plant authority;
3. validates original PRODUCTION_IN ledger;
4. locks FinishedGoodsStock;
5. verifies reversibility;
6. decrements exact produced finished quantity;
7. restores every original ProductionMaterialConsumption exactly;
8. creates PRODUCTION_REVERSAL_IN material ledgers;
9. dedicated valuation trigger restores exact original PRODUCTION_OUT value snapshots;
10. creates finished-goods PRODUCTION_REVERSAL ledger;
11. marks Production REVERSED;
12. marks cost snapshot reversed without rewriting historical cost;
13. writes PRODUCTION_REVERSED audit;
14. commits atomically.

## Material value correctness

A generic adjustment was deliberately not used because it would restore raw materials using current average valuation.

Migration adds a dedicated reversal valuation trigger that:
- finds the original InventoryValueLedger PRODUCTION_OUT movement;
- restores ABS(original valueDelta);
- recalculates resulting moving average from the exact restored value;
- creates InventoryValueLedger movement PRODUCTION_REVERSAL_IN.

Quantity and inventory value therefore reverse together.

## Idempotency

- same reversal idempotency key after success returns reused=true;
- no duplicate material/finished/value ledger;
- different key after REVERSED returns PRODUCTION_ALREADY_REVERSED.

## Cost snapshot

Historical cost remains immutable.
Reversal only records:
- reversedAt;
- reversalReason.

## Commits

- `8297ae09` — reversal state / enum semantics.
- `499411b9` — migration + exact valuation restore trigger.
- `584061bd` — reversal validation.
- `1bfb28b8` — atomic transaction.
- `93bb60ec` — service authorization.
- `fcc4c693` — controller.
- `c20fb6c8` — secured route.
- `0bbba415` — supported conflict error contract.

## Tests

Focused suite:
`backend/tests/integration/production-reversal.p2b05d.integration.test.ts`

Registered in integration index.

D04 coverage:
- exact raw stock restore;
- exact material inventory value restore;
- finished stock compensation;
- compensating ledgers;
- immutable REVERSED state;
- cost reversal marker;
- same-key replay;
- different-key already-reversed;
- Owner/Manager-only;
- tenant isolation;
- forced transaction failure rolls every compensating mutation back.

## Execution

No CI/GitHub workflow change.
Tests are committed/registered, not claimed as executed in this GitHub-only session.
Manual/static transaction, ledger, valuation, RBAC and rollback review: **PASS**.

**D04 DONE.**
