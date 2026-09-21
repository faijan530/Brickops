# D08 — P2B-05D Final Production Certification

Status: **DONE at approved manual/static P0 implementation-certification level — integrated E2E coverage committed/registered; executable combined regression remains REL02**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Scope certified

P2B-05D Production completion now covers:

- Machine and Shift masters;
- structured Machine / Shift / Supervisor / Planned Quantity references;
- legacy free-text Shift compatibility;
- immutable structured reference snapshots;
- standard-vs-actual material variance;
- historical material cost;
- explicitly linked labour direct cost;
- safe partial direct-cost policy for unlinked expenses;
- immutable Production reversal;
- exact raw-material quantity/value restoration;
- finished-stock compensation;
- downstream-stock conflict protection;
- reversal idempotency/concurrency;
- Reverse → Correct Entry immutable correction;
- Production history filters;
- inactive historical references;
- variance/direct-cost/productivity reports;
- existing dashboard integration;
- actionable reversal/correction notification policy;
- Web/Mobile entry/history/correction surfaces;
- offline-safe create behavior preserved; reversal/correction remain online-only.

## Required integrated E2E 1

Committed in:
`backend/tests/integration/production-d08-final.p2b05d.integration.test.ts`

Flow:

```text
material purchase seeds raw stock + valuation
→ create Production recipe
→ create Machine + structured Shift
→ create Supervisor with Plant membership
→ auto-consumption calculation
→ create Production with Machine/Shift/Supervisor/Planned Quantity
→ one approved material override
→ verify raw-material stock decrement
→ verify finished-stock increment
→ verify raw-material PRODUCTION_OUT ledger
→ verify finished-goods PRODUCTION_IN ledger
→ verify immutable material cost snapshot
→ link explicit LabourWorkEntry to Production
→ verify historical direct cost
→ verify variance report
→ reverse before downstream consumption
→ verify exact raw-material quantity restoration
→ verify exact raw-material inventory-value restoration
→ verify finished stock compensation
→ verify compensating ledgers
→ verify audit
→ verify deduped reversal notification intent
→ verify reversed Production excluded from active variance
```

Key expected values in the focused flow:
- raw material starts at 200 @ ₹10;
- Production consumes 12 against standard 10;
- finished output 100;
- material cost snapshot ₹120;
- linked labour ₹500;
- known direct cost ₹620;
- variance +2 / +20%;
- reversal restores raw stock to 200;
- reversal restores raw inventory value to ₹2,000;
- finished available stock returns to 0.

## Required integrated E2E 2

Same suite:

```text
create valued material stock + Production
→ sell/consume one finished brick
→ snapshot stock/ledger state
→ attempt Production reversal
→ receive PRODUCTION_REVERSAL_STOCK_CONFLICT
→ verify raw stock unchanged
→ verify finished stock unchanged
→ verify Production remains POSTED
→ verify no reversal material ledger
→ verify no reversal finished ledger
→ verify no successful-reversal audit
```

This proves failed reversal is non-mutating.

## D08 commits

- `5f99add2` — add full Production certification flows.
- `18d592a0` — register D08 suite in integration index.
- `52944222` — make Decimal assertions serialization-format safe.

Related test integrity cleanup:
- `1c99c9be` — SQL-managed valuation tables are checked through parameterized raw SQL rather than nonexistent Prisma schema delegates.

## Existing focused Production regression inventory

The branch also carries:

### Core Production / Recipe
- `backend/tests/e2e/production.feature1.flow.test.ts`
- `backend/tests/e2e/production-recipe.feature1.flow.test.ts`
- `backend/tests/integration/production.integration.test.ts`
- `backend/tests/unit/production-recipe.validator.test.ts`
- `backend/tests/unit/production.override.validator.test.ts`

### Production ledger / damage / labour
- `backend/tests/e2e/production-ledger-labour.feature4-5.flow.test.ts`
- `backend/tests/integration/production-ledger.integration.test.ts`
- `backend/tests/integration/production-dashboard-damage.feature6-7.integration.test.ts`
- `backend/tests/integration/labour.integration.test.ts`

### Sales downstream integrity
- `backend/tests/e2e/sales-financial-integrity.feature3-4.flow.test.ts`
- `backend/tests/integration/sales.integration.test.ts`

### P2B-05D focused suites
- `production-masters.p2b05d.integration.test.ts`
- `production-structured-refs.p2b05d.integration.test.ts`
- `production-variance.p2b05d.integration.test.ts`
- `production-direct-cost.p2b05d.integration.test.ts`
- `production-reversal.p2b05d.integration.test.ts`
- `production-d07-operations.p2b05d.integration.test.ts`
- `production-d08-final.p2b05d.integration.test.ts`

### Notifications
Existing P2A-05 notification unit/integration/e2e suites remain in the repository, including outbox, targeting, policy, delivery and notification E2E coverage.

## Web / Mobile review

D00-D07 implementation review already certified:

Web:
- structured Production entry selectors;
- offline queue preserves structured refs;
- Production History complete server-side filtering;
- Reverse / Correct Entry actions;
- correction prefill;
- existing Production Dashboard D07 operational intelligence.

Mobile:
- structured Production entry selectors;
- durable option cache;
- canonical online Plant switching;
- offline queued create preserves structured refs;
- Production History;
- complete history filter sheet;
- Reverse / Correct Entry;
- correction prefill;
- reversal/correction online-only.

No second client-side stock/cost calculation authority was introduced.

## Migration review

P2B-05D migrations are additive/state-preserving:

- Machine / Shift masters;
- nullable structured Production references;
- explicit Production-linked labour/direct-cost snapshot fields;
- reversal state/ledger semantics;
- dedicated exact valuation restoration trigger;
- Correct Entry lineage.

Existing historical rows are not destructively backfilled or rewritten.

Executable populated-database migration verification remains a REL01 release gate.

## Performance / concurrency review

Covered structurally by D02/D05/D07:

- bounded report date ranges;
- DB-side history filtering;
- DB-side variance/productivity aggregation;
- immutable cost snapshot reads;
- no N-per-Production report loop;
- Production-specific advisory reversal lock;
- finished-stock row lock;
- conditional stock decrement;
- retry/idempotency;
- sale-vs-reversal race policy;
- no negative stock;
- rollback on failure.

## Security / RBAC review

- tenant identity always comes from authenticated session;
- canonical A05 Plant scope reused;
- Owner explicit all-Plant authority;
- non-Owner zero-membership is not global access;
- Machine/Shift/Supervisor references validated against tenant/Plant;
- reversal Owner/Manager only;
- Supervisor cannot reverse;
- history/reports/dashboard are Plant scoped;
- guessed cross-tenant/cross-Plant IDs fail safely.

## Notification policy

D07 production notification policy is retained:
- no routine alert for every Production;
- no routine alert for every material override;
- reversal = actionable notification;
- corrected Production = actionable notification;
- stable dedupe keys;
- no delivery/read claims.

## Execution statement

Per the current BrickOps execution instruction:
- **no CI**;
- **no GitHub Actions/workflow changes**;
- focused automated suites are committed and registered but are **not claimed as executed** in this GitHub-only work session.

Manual/static architecture, migration, transaction, stock, valuation, RBAC, Web, Mobile, offline-contract and regression review: **PASS**.

The final executable combined backend/Web/Mobile regression is intentionally retained in **REL02**, and populated-database migration/security certification in **REL01**.

## Result

**D08 DONE.**

**P2B-05D Production Operations implementation workstream is now complete: D00–D08 DONE.**

Next active task:
**CS-R01 — Unified Customer Statement Security / Document Hardening**.
