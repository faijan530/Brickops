# BrickOps Phase 2 Development Guide

> BrickOps is already live. Protect the current production system first.

## Branch Model

- `master` — current live/stable production branch.
- `release/phase-2` — next-release integration branch, cut from the live `master` baseline.
- Every Phase 2 module/enhancement gets a small feature branch from `release/phase-2`.
- Module PRs target `release/phase-2`, never `master`.
- Only after the integrated release branch passes full functional, regression, security, migration and NFR certification is it merged to `master` and tagged/deployed.

```text
master (LIVE/STABLE)
  └── release/phase-2
       ├── feature/p2a-01-dashboard-reports
       ├── feature/p2a-02-super-admin-subscription
       ├── feature/p2a-03-public-website
       ├── ...
       └── feature/p2b-06-ai-automation
```

After Phase 2 production stabilization, `master` is again the stable baseline for the next release branch.

## Authoritative Documentation

Before implementing any module, read in this order:

1. the approved Phase 2 module PRD + DLD in Confluence;
2. **BrickOps — Phase 2 Engineering, Testing & Release Development Guide**;
3. affected existing BrickOps module PRD/DLD(s);
4. BrickOps Production Hardening/NFR pages;
5. **BrickOps — As-Built PRD/DLD Reconciliation Addendum**;
6. current production implementation/data contract for compatibility;
7. Final Product Definition for broader product intent.

Execution index: **BrickOps — Phase 2 Documentation Completion & Development Branch Matrix**.

If a document and current live behavior conflict in a way that can change accounting, inventory, permissions or persisted contracts, do not guess. Preserve live behavior and surface the conflict before making that change.

## Architecture

BrickOps remains a modern modular monolith.

Preferred backend dependency direction:

```text
Route / Controller
      ↓
Application / Domain Service
      ↓
Repository / Gateway
      ↓
Prisma
      ↓
PostgreSQL
```

Use SOLID, KISS and YAGNI. Keep controllers thin, transactions explicit, domain terminology clear, and cross-module dependencies intentional. Do not introduce microservices, generic frameworks or abstraction layers without a demonstrated requirement.

## Existing Behavior Is a Compatibility Contract

Preserve at minimum:

- tenant and plant isolation;
- current API URLs and accepted payloads unless an explicit migration/deprecation is approved;
- customer/vendor/labour ledger integrity;
- opening balances as ledger/accounting events;
- explicit advance semantics (`AUTO` is not silently converted to `ADVANCE`);
- purchase/raw-stock transaction integrity;
- production raw-consumption + finished-stock integrity;
- sale/customer/stock cancellation and reversal integrity;
- non-negative inventory protections;
- invoice idempotency and stable issued invoice numbers;
- cashier accountability and reversals;
- immutable audit/financial history.

Prefer additive database migrations. Test migrations on production-shaped data.

## API / Data Rules

- Keep `/api/v1` backward compatible.
- Derive tenant from authenticated context, never request input.
- Authorize plant/resource on the server.
- Use explicit lifecycle action endpoints for stateful transitions (`/cancel`, `/reverse`, `/start`, `/complete`) instead of a generic status patch when side effects exist.
- Use Prisma transactions for multi-write financial/inventory operations.
- Use Decimal for financial math.
- Retry-sensitive writes require stable idempotency keys/operation IDs.
- No direct editable balance/stock fields when the authoritative state is ledger-derived.

## Security

Every module must cover:

- authentication;
- RBAC/capability checks;
- tenant/plant BOLA/IDOR prevention;
- input validation/sanitization;
- rate limiting where abuse-sensitive;
- secret/PII-safe logs;
- audit for business-critical changes;
- secure private files/signed downloads where applicable.

## Testing — Mandatory

A happy-path UI is not sufficient.

Each module needs:

- unit tests;
- service/repository integration tests where useful;
- API integration tests;
- E2E critical workflows;
- positive cases;
- negative cases;
- edge/boundary cases;
- concurrency/idempotency cases;
- tenant/plant/RBAC/BOLA cases;
- regression tests for every existing flow touched.

### Mocking Rule

For E2E, use:

- real BrickOps production code;
- real PostgreSQL test database/isolated schema;
- real Prisma schema/migrations;
- real internal domain services/repositories.

Mock/stub only true external boundaries such as:

- payment gateway;
- SMS/WhatsApp/email provider;
- map/geocoding provider;
- external object storage when a local test adapter cannot exercise the contract;
- external AI/speech provider.

Do **not** mock Prisma, BrickOps repositories or BrickOps internal business services merely to make E2E pass.

## If Direct Testing Is Not Possible

Never invent `PASS`.

Provide and execute where possible a reproducible local verification block:

```text
Prerequisites
Environment variables
Database preparation
Migration command
Seed/test data
Exact build/test commands
Exact manual user flow
Expected result
Evidence/logs/screenshots to capture
Cleanup
```

Typical local/manual evidence may be needed for installed PWA behavior, browser offline/network transitions, GPS/location permission, printer behavior and provider sandbox behavior.

## Definition of Done for a Module PR

Before merging a feature PR into `release/phase-2`:

- PRD/DLD acceptance criteria implemented;
- migration reviewed/tested;
- backend/frontend build and typecheck pass where impacted;
- UT/integration/API/E2E pass;
- positive/negative/edge/concurrency/security tests pass;
- impacted live regression suite passes;
- no unresolved P0/P1 defect;
- local-only verification evidence completed where required;
- docs/API/schema synchronized;
- PR explicitly states backward-compatibility impact.

## Release Certification

After module PRs merge into `release/phase-2`, certify the release as one integrated product before opening the PR to `master`.

Test at minimum:

- auth/onboarding/plant/staff/access;
- opening balances and advances;
- purchases/raw stock;
- production/finished stock;
- customers/vendors/payments;
- labour/expenses/cashier;
- sales/invoices/returns;
- dashboard/reports;
- export/import/backup restore evidence;
- notifications/audit;
- offline/PWA/idempotency/conflicts;
- subscription/Super Admin;
- any Phase 2B modules included in the release;
- tenant/plant isolation;
- production-shaped migration from current `master`.

Then:

```text
release/phase-2
→ reviewed PR to master
→ test exact merge commit
→ tag exact release commit
→ deploy exact commit
→ smoke test production
```

## Phase 3 Boundary

Cash & Bank Management is deliberately Phase 3. Do not build a partial alternate Cash/Bank ledger during Phase 2.

Existing Cashier Account, payment methods and customer/vendor/labour/expense ledgers remain operational. Phase 3 will integrate with them rather than replace them.

## Core Principle

> Extend BrickOps. Do not rebuild BrickOps.
