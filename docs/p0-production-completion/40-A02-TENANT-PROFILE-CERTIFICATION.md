# A02 — Tenant Business Profile / Locale / Timezone Certification

Status: **DONE — implementation + manual source/security/data-integrity review PASS under the active P0 execution-mode override**

Branch: `integration/p0-production-ready`

Base check before certification evidence:
- `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`
- integration branch: **393 commits ahead / 0 behind**.

No GitHub Actions/CI was created or used. Runtime commands are not claimed as executed.

## Delivered contract

### API
- `GET /api/v1/tenants/me/profile`
- `PATCH /api/v1/tenants/me/profile`

Both derive tenant identity from authenticated JWT context. No tenant id is accepted as an update target.

Mutation is protected by:
- `jwtAuthMiddleware`;
- `requireRoles("Owner")`;
- a second Owner guard in `TenantService.updateMyProfile()`.

### Profile fields
Additive Tenant fields:
- `legalName`;
- `address`;
- `state`;
- `district`;
- `pincode`;
- `mobile`;
- `email`;
- `defaultTimezone`;
- `defaultLocale`.

Existing authoritative fields retained:
- `businessName`;
- `businessType`;
- `gstin`.

Logo is intentionally excluded because it belongs to A03.

No arbitrary invoice-settings JSON was added.

## Migration safety

Migration:
- `backend/prisma/migrations/20260918235900_p2b05a_tenant_profile/migration.sql`

Behavior:
- optional identity/address/contact fields are nullable;
- existing populated tenants remain valid;
- `defaultTimezone` receives `Asia/Kolkata`;
- `defaultLocale` receives `en-IN`;
- no existing column/table/index is dropped or rewritten;
- no invoice/sales/ledger data is updated.

Schema commit:
- `6b5ed963` — `feat(tenant): add business profile fields`

Migration commit:
- `1a610759` — `db(tenant): add additive profile columns`

## Validation / product policy

Profile payload is strict and rejects unknown fields.

Validated:
- business/legal-name lengths;
- bounded address/location lengths;
- 6-digit PIN;
- Indian 10-digit mobile;
- email format + lowercase normalization;
- GSTIN uppercase normalization + existing 15-character compatibility contract;
- IANA timezone validity;
- product locale registry.

Current locale registry:
- `en-IN`

This deliberately does not claim unsupported localized BrickOps UI. The registry can be extended when an actual locale is product-supported.

Timezone validation accepts valid IANA zones rather than storing arbitrary text.

Commits:
- `0dbaedcb` — `feat(tenant): define profile locale timezone policy`
- `65cd8717` — `feat(tenant): validate profile updates strictly`

## Persistence / GSTIN behavior

`TenantRepository.updateTenantProfile()`:
- updates only the authenticated Tenant row;
- pre-checks duplicate non-null GSTIN;
- maps database uniqueness races to `TENANT_DUPLICATE_GSTIN`;
- allows GSTIN removal via `null`;
- returns only bounded profile fields.

New registrations now seed Tenant contact mobile/email from the registration request, while upgraded legacy tenants may keep these fields null.

Commit:
- `6c0e03a6` — `feat(tenant): add profile persistence boundary`

## Service / audit behavior

`TenantService.updateMyProfile()`:
- rechecks Owner role;
- loads the current same-tenant profile;
- applies only validated patch fields;
- records `TENANT_PROFILE_UPDATED`;
- audit old/new values are limited to fields present in the patch.

Commits:
- `121c4523` — `feat(tenant): add owner profile service`
- `2a7da89b` — `feat(tenant): expose profile controller actions`
- `7c12f2b` — `feat(tenant): add authenticated profile routes`

## Invoice/GST authority reconciliation

BrickOps already has a plant-specific `BusinessInvoiceProfile` and GST registration authority.

A02 does not replace either one.

Effective invoice identity order remains:
1. GST registration / issued tax snapshot where applicable;
2. saved plant-specific `BusinessInvoiceProfile`;
3. tenant-wide A02 profile as fallback;
4. plant operational fields as the final legacy fallback.

This prevents two competing business-identity sources while allowing the new tenant profile to improve invoices that do not yet have a plant-specific invoice profile.

Commits:
- `ff8f7d71` — `fix(invoice): use tenant profile as identity fallback`
- `30c23b3e` — `fix(invoice): parenthesize tenant district fallback`
- `42741b35` — `test(tenant): verify invoice profile fallback authority`

## Historical invoice integrity

Profile update code touches only `Tenant` plus `AuditLog`.

It does not update:
- `Sale`;
- `InvoiceSnapshot`;
- `InvoiceSnapshotItem`;
- ledgers;
- payment rows;
- stock rows.

Focused integration coverage creates a real historical Sale + InvoiceSnapshot, updates business identity/GST/address, then verifies the historical snapshot remains unchanged.

This preserves the immutable historical billing snapshot rule.

## Security / negative coverage

Focused file:
- `backend/tests/integration/tenant-profile.p2b05a.integration.test.ts`

Coverage:
- authenticated profile read;
- upgraded/legacy null optional fields;
- partial update preserves omitted values;
- invalid timezone;
- unsupported locale;
- invalid GSTIN;
- invalid PIN;
- unknown/tenantId spoof field rejection;
- another tenant cannot target the first tenant;
- Manager may read own-tenant profile but cannot mutate it;
- GSTIN normalization;
- duplicate GSTIN returns deterministic 409;
- historical invoice snapshot remains unchanged.

Commits:
- `3c061ab4` — `test(tenant): cover A02 profile security and immutability`
- `9511e05c` — `test(tenant): cover legacy null profile rows`

## Web / Mobile contract parity

No pre-existing profile client/settings surface existed.

A02 adds only thin typed clients using the real backend API:
- `frontend/src/services/api/tenant-profile.ts`
- `mobile/src/modules/tenant/profile-api.ts`

No mock/fallback business data is introduced.

Actual profile UI remains owned by A07 as required by the P2B-05A task catalog.

Commits:
- `c32a5da1` — `feat(web): add typed tenant profile API`
- `83cb3629` — `feat(mobile): add typed tenant profile API`

## Local QA plan retained

Later local QA should run the A02 T1/T2/T3/T4/T7 matrix, including:
- Prisma validate/generate/migration;
- backend lint/compile + focused integration test;
- Web production build;
- Mobile verify/type/lint;
- disposable PostgreSQL migration from current Phase-2 shape.

These commands are not claimed as executed in this ChatGPT-led manual review.

## Exit decision

Manual schema/migration/API/security/data-integrity/Web/Mobile contract review: **PASS**.

Concrete unresolved A02 P0 defect: **NONE identified after implementation**.

Therefore:
- A02 → **DONE**;
- A03 Tenant Logo Storage is the next tracker task.
