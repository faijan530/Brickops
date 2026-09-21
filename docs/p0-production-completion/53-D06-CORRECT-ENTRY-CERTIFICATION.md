# D06 — Correct Entry Flow Certification

Status: **DONE — immutable Reverse → Correct Entry flow implemented across backend/Web/Mobile with focused integration coverage committed**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Core rule

A posted Production is never edited in place.

Correction is:

`POSTED original → reverse original → create NEW corrected Production`

The original remains in history as REVERSED.

## Backend lineage

Production now supports:
`correctionOfProductionId`

Rules:
- optional;
- source must exist in same tenant;
- source must belong to same Plant;
- source must already be REVERSED;
- one original can have one direct corrected Production;
- corrected Production is a completely new stock-affecting row;
- correction lineage is unique and queryable;
- idempotent replay with the same Production idempotency key remains safe.

Schema/migration:
- `ad4c8237`
- `a6ba4d3a`

Validation/persistence/security:
- `ead6d15c`
- `66e92b5e`
- `7bd9bd78`
- `cb091c7b` — correction uniqueness concurrency mapping.
- `52e3251d` — preserve idempotent corrected-entry replay.
- `78ceed10` — expose correction lineage in Production history/detail.

## Web

Production History now shows, for Owner/Manager:
- Reverse on POSTED records;
- required reversal reason modal;
- online-only guard;
- server conflict message;
- Correct Entry on REVERSED records;
- Corrected badge after a linked corrected Production exists.

Correct Entry navigates to:
`/dashboard/production/entry?correctFrom=<productionId>`

The entry screen:
- loads the reversed original from server;
- pre-fills Plant;
- Brick/Product;
- Machine;
- structured Shift;
- Supervisor;
- Planned Quantity;
- legacy Shift;
- produced quantity;
- notes;
- source recipe;
- material actual/calculated quantities;
- override flags/reasons;
- Production date;
- sends `correctionOfProductionId` only on the new save;
- generates a fresh Production idempotency key;
- blocks offline correction;
- keeps source recipe preference when still available.

Commits:
- `9ce52e3e`
- `3b6851d0`
- `4fc1b495`
- `a09ec758`
- `10ac147a`

## Mobile

Added Production History:
- posted/reversed status;
- quantity/context;
- Owner/Manager Reverse action;
- required reason;
- online-only reversal;
- Correct Entry action for reversed originals;
- Corrected status when lineage exists.

Correct Entry opens:
`/production/new?correctFrom=<productionId>`

Mobile entry:
- ignores normal offline draft loading for correction;
- does not auto-save correction into the normal offline draft;
- requires OPERATIONAL/online access;
- loads source from backend;
- switches canonical active Plant through server first;
- pre-fills structured refs, quantity, recipe/materials/overrides/date/notes;
- adds `correctionOfProductionId` to the new Production payload;
- never queues correction into offline outbox.

Commits:
- `d58b498b`
- `b1c0e253`
- `c3b39254`
- `ccff2f70`
- `938eb2b9`

## Focused backend verification

Extended:
`backend/tests/integration/production-reversal.p2b05d.integration.test.ts`

Coverage:
- correction before source reversal rejected;
- reversal then corrected Production succeeds;
- new Production has new ID and POSTED status;
- original remains REVERSED and immutable;
- lineage stored;
- same idempotency key replays same corrected Production;
- second independent correction rejected;
- source detail exposes corrected Production;
- cross-Plant source rejected;
- cross-tenant source rejected.

Commit:
- `45ce427c`

## Offline policy

Reversal/correction is online-only.

Reason:
- both operations depend on current server stock/ledger state;
- stale offline state must never decide reversibility;
- an offline-created Production can be corrected only after it has synced and exists as a server POSTED Production.

## Result

**D06 DONE.**

Next active task:
**D07 — History Filters, Reports, Dashboard & Alerts Integration**.
