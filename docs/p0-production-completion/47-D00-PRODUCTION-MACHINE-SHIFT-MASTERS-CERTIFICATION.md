# D00 — Production Machine / Shift Masters Certification

Status: **DONE — implementation + manual/static migration/security review PASS with focused integration coverage committed**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Goal

Provide the smallest reusable plant-scoped Machine and Shift master prerequisite required by P2B-05D Production completion.

No production posting, stock, recipe, cost, ledger or historical Production row was changed in D00.

## Schema

Added:

### ProductionMachine
- id;
- tenantId;
- plantId;
- name;
- optional code;
- ACTIVE/INACTIVE status;
- createdAt/updatedAt;
- deletedAt;
- tenant + plant relations.

Uniqueness:
- tenant + plant + name;
- tenant + plant + optional code.

### ProductionShift
- id;
- tenantId;
- plantId;
- name;
- optional startTime/endTime in validated HH:mm application format;
- ACTIVE/INACTIVE status;
- createdAt/updatedAt;
- deletedAt;
- tenant + plant relations.

Uniqueness:
- tenant + plant + name.

Schema commit:
- `5906531c`

## Migration

Forward-only migration:
- `backend/prisma/migrations/20260919091000_p2b05d_production_machine_shift_masters/migration.sql`

Behavior:
- creates two new tables;
- creates indexes/unique constraints;
- adds Tenant/Plant foreign keys;
- does not update or backfill existing Production rows;
- does not change stock, ledgers, sales, billing or historical production.

Commit:
- `fee41e5c`

This is safe for populated Phase-2 data at the static migration level because it is purely additive.

Executable populated-DB migration verification remains part of REL01.

## API

Base:
`/api/v1/production-masters`

Machines:
- GET `/machines`
- POST `/machines`
- PATCH `/machines/:id`

Shifts:
- GET `/shifts`
- POST `/shifts`
- PATCH `/shifts/:id`

There is intentionally no hard-delete endpoint.

Inactivation uses:
`status=INACTIVE`

This preserves master rows so D01 production history can keep readable references after a master is retired.

## Validation

Machines:
- plantId UUID;
- name trimmed 2–100 chars;
- optional code 1–30 chars;
- code normalized uppercase;
- update requires at least one field;
- status ACTIVE/INACTIVE.

Shifts:
- plantId UUID;
- name trimmed 2–100 chars;
- optional start/end time;
- HH:mm validation;
- overnight shifts such as 22:00 → 06:00 are allowed;
- update can clear start/end time;
- status ACTIVE/INACTIVE.

Commit:
- `09613b01`

## Persistence

Repository:
- every read/write is tenant-scoped;
- optional plant-scoped listing;
- non-Owner list can be limited to an explicit allowed plant-id set;
- no delete method;
- inactive rows remain queryable.

Commit:
- `f9d227de`

## Security / service rules

Canonical shared plant authorization is reused:
- Owner = explicit tenant-wide authority;
- non-Owner = active UserPlant membership only;
- selected plant must still belong to the authenticated tenant;
- creation requires ACTIVE plant;
- reactivation requires ACTIVE plant;
- Manager may mutate only an allowed plant;
- cross-tenant guessed entity id returns not found;
- no custom/duplicate plant authorization model.

Duplicate handling:
- Machine duplicate name/code per plant → `PRODUCTION_MACHINE_DUPLICATE`;
- Shift duplicate name per plant → `PRODUCTION_SHIFT_DUPLICATE`.

Audit:
- machine created/updated/inactivated;
- shift created/updated/inactivated;
- plant id attached to audit record.

Commit:
- `0f047dae`

## Controller / routes

Mutation roles:
- Owner;
- Manager.

Reads:
- authenticated user;
- service applies operational plant scope.

Commits:
- `e8f0d85a` — controller.
- `cc3b5ade` — routes.
- `faaaef21` — app mount.

## Focused integration coverage

File:
`backend/tests/integration/production-masters.p2b05d.integration.test.ts`

Registered in:
`backend/tests/integration/index.test.ts`

Coverage:
- Machine create;
- code normalization;
- duplicate name;
- duplicate code;
- same name/code allowed at another plant;
- Shift create;
- overnight Shift;
- invalid HH:mm;
- duplicate Shift;
- Owner plant-filtered list;
- cross-tenant Plant BOLA;
- Manager unfiltered list limited to membership plant;
- Manager cannot list/create/update another plant;
- cross-tenant guessed Machine id update blocked;
- Machine inactivation;
- Shift inactivation;
- inactive master remains readable;
- audit evidence;
- inactive Plant rejects new production master creation.

Commits:
- `ebabb406`
- `d709066a`
- `f1c46209`

## UI decision

The authoritative verification matrix assigns D00:
- T1 migration;
- T2 backend integration;
- T7 security/integrity.

Web/Mobile Production selectors and structured reference UI are explicitly D01 (T3/T4).

Therefore no premature duplicate Machine/Shift UI was added in D00.

## Execution evidence

Per current BrickOps execution mode:
- no CI;
- no GitHub workflow changes;
- focused automated tests are committed and registered but are not claimed as executed in this GitHub-only work session.

Manual/static schema + migration + API + authorization + data-integrity review: **PASS**.

## Result

**D00 DONE.**

Next active task:
**D01 — Structured Production References**.
