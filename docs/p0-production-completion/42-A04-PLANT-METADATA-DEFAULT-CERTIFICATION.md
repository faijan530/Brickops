# A04 — Plant Metadata + Default Plant Semantics Certification

Status: **DONE — implementation + manual source/security/concurrency review PASS under the active P0 execution-mode override**

Branch: `integration/p0-production-ready`

Base check before certification evidence:
- `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`
- integration branch: **450 commits ahead / 0 behind**.

No GitHub Actions/CI was created or used. Runtime commands are not claimed as executed.

## Delivered metadata

Additive Plant fields:
- `latitude` nullable;
- `longitude` nullable;
- `timezone` nullable.

Null timezone means:
- inherit tenant/default business timezone at the product/UI layer.

No existing Plant field was removed or repurposed.

`responsibleUserId` remains the existing authoritative responsibility concept.

## Validation

Latitude:
- -90 through 90.

Longitude:
- -180 through 180.

Timezone:
- valid IANA timezone when supplied;
- nullable to inherit Tenant timezone.

Create/update payloads are strict and reject unknown fields.

Authority:
- `backend/src/modules/plant/validator/plant.validator.ts`

Commit:
- `f079ef07`

## Migration safety

Migration:
- `backend/prisma/migrations/20260919003000_p2b05a_plant_metadata_default/migration.sql`

Before adding uniqueness enforcement, migration repairs legacy default state:
1. clears default from inactive/deleted plants;
2. deterministically keeps only the oldest active default if duplicates exist;
3. backfills the oldest active plant for tenants with active plants but no default;
4. creates a partial unique index allowing at most one non-deleted default per tenant.

No operational/sales/inventory/ledger data is rewritten.

Commits:
- `d539d5ce` — schema metadata
- `548f60f7` — migration/default repair

## Default lifecycle policy

### Plant creation
Creation remains quota-safe under the existing tenant plant-limit advisory lock.

It additionally takes a tenant default-plant advisory lock.

If the tenant has no active default:
- the newly-created plant becomes default.

Additional plants:
- do not steal default automatically.

### Explicit set-default
New endpoint:
- `POST /api/v1/plants/:id/set-default`

Rules:
- JWT required;
- Owner-only route guard;
- Owner-only service guard;
- target must belong to authenticated tenant;
- target must be ACTIVE and not deleted;
- current defaults are cleared and target is set in one DB transaction;
- logical operation is serialized by tenant advisory lock;
- audit is written in the same transaction.

### Default plant inactivation
If current default becomes INACTIVE:
- its `isDefault` flag is cleared;
- the oldest remaining ACTIVE non-deleted plant becomes default;
- deterministic tie-break: `createdAt ASC, id ASC`;
- if none remains, tenant has no default.

### Reactivation
If an INACTIVE plant is reactivated when no active default exists:
- that plant becomes default.

If a valid default already exists:
- reactivation does not steal default.

Authority:
- `backend/src/modules/plant/repository/plant.repository.ts`

Primary commits:
- `358d937e`
- `1a4cb1b3`
- `4181a30a`

## Audit behavior

Explicit default changes write:
- `PLANT_DEFAULT_CHANGED`

Automatic fallback/reactivation default changes also write:
- `PLANT_DEFAULT_CHANGED`

Automatic default audit is committed inside the same DB transaction as the Plant state mutation.

Existing:
- PLANT_UPDATED;
- PLANT_RESPONSIBLE_CHANGED;
- PLANT_CREATED

remain unchanged.

## Authorization / regression safety

Existing responsibility behavior is preserved:
- Owner-only responsibility mutation;
- same-tenant active responsible user;
- assignment grants/reactivates required UserPlant membership.

Existing Manager plant-management scope is preserved.

During A04 review an accidental predicate briefly required the target Plant itself to be ACTIVE inside `hasActivePlantAccess()`, which would have blocked a Manager from reactivating an assigned inactive Plant.

That regression was removed in:
- `614bb647` — `fix(plant): preserve manager access to inactive assignments`

A04 does **not** implement active-session invalidation/reselection. That remains exclusively A05.

## Web / Mobile contract parity

Existing shared clients were extended rather than duplicated.

Web:
- `PlantDto` exposes latitude/longitude/timezone;
- create/update payload supports metadata;
- `setDefaultPlant()` calls the new endpoint.

Mobile:
- existing management `PlantOption` exposes metadata/default;
- create supports metadata;
- update metadata helper;
- set-default helper.

Commits:
- `995f567e`
- `e3dbcd52`
- `f1622e25`

Actual metadata/default UI completion remains in A07.

## Focused integration coverage

File:
- `backend/tests/integration/plant-metadata-default.p2b05a.integration.test.ts`

Registered in:
- `backend/tests/integration/index.test.ts`

Coverage includes:
- first plant becomes default;
- second plant does not steal default;
- metadata persistence;
- null timezone inheritance contract;
- invalid latitude;
- invalid longitude;
- invalid timezone;
- explicit set-default;
- concurrent set-default leaves exactly one default;
- cross-tenant guessed plant blocked;
- Manager set-default blocked;
- inactivating default selects deterministic active fallback;
- inactive plant cannot be default;
- metadata can be cleared to null;
- no-active-plant state permits no default;
- reactivation restores a default when none exists.

Commits:
- `5b1057dc`
- `f60e97e3`

## Local QA plan retained

Later local QA should run:
- Prisma validate/generate;
- fresh + Phase-2-shaped migration;
- backend lint/compile;
- integration suite;
- concurrent set-default against PostgreSQL;
- Web/Mobile build/verify after A07 UI work.

These commands are not claimed as executed in this ChatGPT-led manual review.

## Exit decision

Manual schema/migration/API/concurrency/default-lifecycle/regression review: **PASS**.

Concrete unresolved A04 P0 defect: **NONE identified after regression correction**.

Therefore:
- A04 → **DONE**;
- A05 Active Plant Invalidation / Reselection & Plant Inactivation Safety is the next tracker task.
