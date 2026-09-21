# D01 — Structured Production References Certification

Status: **DONE — additive implementation + manual/static backend/Web/Mobile/offline review PASS with focused integration coverage committed**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Goal

Add optional structured production metadata without changing existing production stock truth:

- Machine;
- structured Shift while preserving legacy free-text `shift`;
- Supervisor;
- Planned Quantity.

Historical names are snapshotted so master/user changes never rewrite the original production context.

## Schema and migration

Production now has nullable:

- `machineId`;
- `machineName`;
- `shiftId`;
- `shiftName`;
- `supervisorUserId`;
- `supervisorName`;
- `plannedQuantity`.

Relations:
- Machine → ProductionMachine;
- structured Shift → ProductionShift;
- Supervisor → User.

Indexes:
- tenant + machine;
- tenant + structured shift;
- tenant + supervisor.

The existing:
- `shift String?`;
- quantityProduced;
- recipe;
- material consumption;
- stock/ledger logic

remain unchanged.

Commits:
- `b4a24aff` — structured Production schema.
- `3d83212b` — forward-only nullable-column migration.

Migration has no backfill and changes no existing Production, stock, ledger or cost values.

## Backend request validation

Create Production now optionally accepts:
- machineId UUID;
- shiftId UUID;
- supervisorUserId UUID;
- plannedQuantity positive whole number.

Legacy `shift` remains accepted.

Commit:
- `84e0d2d8`

## Server authority and snapshots

For a new Production:

### Machine
Must be:
- same tenant;
- same selected plant;
- ACTIVE;
- not deleted.

Failure:
`PRODUCTION_MACHINE_INVALID`.

Snapshot:
`machineName`.

### Structured Shift
Must be:
- same tenant;
- same selected plant;
- ACTIVE;
- not deleted.

Failure:
`PRODUCTION_SHIFT_INVALID`.

Snapshot:
`shiftName`.

### Supervisor
Must be:
- active same-tenant user;
- authorized for the selected plant under the canonical operational plant-scope rules.

Failure:
- `PRODUCTION_SUPERVISOR_INVALID`, or
- `PRODUCTION_SUPERVISOR_PLANT_INVALID`.

Snapshot:
`supervisorName`.

Owner remains explicit all-plant authority; non-Owner users require active plant membership.

Commit:
- `2369a5c6`

## Repository/history behavior

Production list/detail now includes current:
- Machine;
- structured Shift;
- Supervisor

for convenience.

Immutable snapshot columns remain on Production independently of later:
- rename;
- inactivation;
- user display-name change;
- eventual relation removal.

No stock or material transaction code was changed.

Commit:
- `c865a0f0`

## Safe Supervisor options

A concrete cross-role gap was discovered during D01 UI integration:

The generic Staff API is Owner-only, but Supervisor-role users are allowed to record production.

D01 therefore adds the narrow read-only endpoint:

`GET /api/v1/production-masters/supervisors?plantId=<uuid>`

Rules:
- authenticated;
- caller must have operational access to requested plant;
- requested plant must be ACTIVE;
- options are active same-tenant users who are Owner or have active membership to that plant;
- response exposes only:
  - id;
  - fullName;
  - role name.

No mobile/email/private staff-management fields are exposed.

Commits:
- `6aafc645` — validation.
- `35a552f1` — scoped query.
- `7b948f8f` — plant authorization.
- `2a68d2cb` — controller.
- `7abbfa65` — route.

## Web production entry

Existing entry screen now supports optional:
- Machine;
- structured Shift;
- Supervisor;
- Planned Quantity.

Options are loaded using the selected Plant.

Structured Shift is preferred while the legacy Shift field remains as explicit compatibility fallback.

Empty optional UUID selections are removed from the request instead of sending invalid empty strings.

Offline Production queue type preserves all new structured fields.

Commits:
- `be977189` — structured reference APIs.
- `230b9b9c` — form validation.
- `b2bc28f5` — selectors.
- `75abeba0` — empty-value safety.
- `e8c2e18e` — offline queue fields.
- `62702167` / `d70b4458` — role-safe Supervisor options.

## Mobile production entry

Existing Mobile entry screen now supports:
- cached plant-scoped Machine options;
- cached plant-scoped structured Shift options;
- safe scoped Supervisor options;
- Planned Quantity;
- legacy Shift fallback;
- draft persistence;
- Use Last persistence;
- online submission;
- offline outbox payload.

Structured Shift selection also maintains a legacy Shift text value for compatibility.

If option data is being loaded or the app is offline, an existing draft’s structured IDs are not silently discarded.

When an offline queued Production later synchronizes:
- immutable plant/reference IDs remain in the payload;
- server-side D01 validation remains authoritative;
- an invalid/inactive reference fails safely rather than being silently remapped.

The Production entry plant switch was also aligned with A05:
- online plant changes update canonical server session first;
- offline changes remain local/last-verified and are revalidated during sync.

Commits:
- `c0cffdf7` — Mobile API.
- `bbb852ee` — draft/payload persistence.
- `f86486cc` — selectors.
- `6d3e6675` — canonical online plant switch.
- `72cd3eff` / `f64aceb3` — safe Supervisor options.
- `b66e29ff` — offline/draft reference preservation.

## Focused integration coverage

File:
`backend/tests/integration/production-structured-refs.p2b05d.integration.test.ts`

Registered in:
`backend/tests/integration/index.test.ts`

Coverage includes:
- old client using only legacy `shift`;
- valid Machine/Shift/Supervisor/Planned Quantity;
- snapshot persistence;
- Production detail relations;
- rename/inactivation does not rewrite snapshots;
- historical detail returns old snapshots while relations may now be inactive;
- inactive Machine rejected on new Production;
- inactive Shift rejected;
- cross-plant Machine rejected;
- cross-plant Shift rejected;
- cross-tenant Machine rejected;
- cross-tenant Shift rejected;
- Supervisor without plant access rejected;
- invalid Planned Quantity rejected;
- Supervisor-role caller can read safe Supervisor options for own plant;
- Supervisor-role caller gets 403 for another plant;
- Supervisor-options response does not expose phone/email.

Commits:
- `2b9bba43`
- `3e4084a6`
- `9ded47b1`
- `d6c2bd2b`

## Stock / ledger safety

D01 does not modify:
- material stock decrement logic;
- finished stock increment logic;
- MaterialStockLedger;
- ProductionLedger;
- recipe calculation;
- cost snapshot calculation;
- idempotency behavior.

The new fields are metadata only.

## Execution evidence

Per current BrickOps rules:
- no CI;
- no GitHub workflow changes;
- focused automated tests are committed/registered but are not claimed as executed in this GitHub-only work session.

Manual/static review completed across:
- schema/migration;
- Production service/repository;
- plant/tenant authorization;
- Web entry/offline queue;
- Mobile entry/drafts/outbox;
- legacy shift compatibility.

Executable combined regression remains mandatory in REL02.

## Result

**D01 DONE.**

Next production tasks:
- **D02 — Material Variance / Process Wastage Analytics**
- **D03 — Historical Direct Production Cost**

These two may proceed independently after D01.
