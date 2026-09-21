# A03 — Tenant Logo Storage / API / UI Certification

Status: **DONE — implementation + manual source/security/data-integrity/Web UI review PASS under the active P0 execution-mode override**

Branch: `integration/p0-production-ready`

Base check before certification evidence:
- `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`
- integration branch: **433 commits ahead / 0 behind**.

No GitHub Actions/CI was created or used. Runtime commands are not claimed as executed.

## Delivered storage model

Tenant now stores only:
- `logoStorageKey`

Binary logo content is isolated in:
- `TenantLogoAsset`

Storage model:
- randomized server-generated key;
- tenant-scoped object;
- MIME type;
- binary bytes;
- byte size;
- created timestamp.

The storage implementation is hidden behind `TenantLogoStorage` so the backing provider can be replaced later without changing tenant/profile/API contracts.

Current configured provider:
- `database`

This avoids ephemeral local filesystem risk on hosted Node deployments and uses the existing Neon/PostgreSQL durability boundary.

Schema/migration:
- `backend/prisma/migrations/20260919000500_p2b05a_tenant_logo/migration.sql`

Primary commits:
- `ef8a03b1` — persistent logo asset schema
- `e8711112` — forward-only logo migration
- `5eb2be15` — configured storage provider boundary

## Image security policy

Accepted MIME types:
- `image/png`
- `image/jpeg`

Maximum:
- 512 KB decoded image bytes
- 2048 × 2048 px

Minimum:
- 16 × 16 px

The server does not trust:
- filename;
- extension;
- browser MIME alone;
- user-supplied storage paths.

PNG validation includes:
- signature;
- chunk bounds;
- CRC integrity;
- IHDR structure;
- 8-bit RGB/RGBA restriction;
- non-interlaced restriction;
- decompression bounded by expected pixel size;
- scanline filter validation;
- required IDAT/IEND;
- no trailing data.

JPEG validation includes:
- SOI/EOI;
- segment bounds;
- SOF dimensions;
- dimension limits.

Base64 decoding is bounded before decode and rechecked after decode.

Authority:
- `backend/src/modules/tenant/service/tenant-logo.policy.ts`

## API

Authenticated:
- `GET /api/v1/tenants/me/logo`

Owner-only mutation:
- `POST /api/v1/tenants/me/logo`
- `DELETE /api/v1/tenants/me/logo`

Upload body:
- strict `mimeType`;
- strict `dataBase64`;
- unknown fields rejected.

The target tenant always comes from `req.auth.tenantId`; no tenant id from the request body is accepted.

GET:
- tenant-scoped;
- returns binary content with stored validated MIME;
- private/no-store cache policy;
- returns 404 for absent/missing logo.

## Replacement / delete safety

Logo replacement:
1. validate bytes before storage;
2. store new object under a randomized key;
3. transactionally swap the tenant storage key and write audit history;
4. if key swap fails, clean the new object best-effort;
5. after successful swap, delete the old object best-effort.

Logo delete:
1. transactionally clear the tenant storage key and audit it;
2. delete previous object best-effort.

A cleanup failure never restores a stale logo reference or blocks core tenant operations.

Authority:
- `backend/src/modules/tenant/repository/tenant-logo.repository.ts`
- `backend/src/modules/tenant/service/tenant-logo.service.ts`
- `backend/src/modules/tenant/storage/tenant-logo.storage.ts`

## Failure isolation

If a Tenant has a stored key but the backing object is missing:
- `GET /tenants/me/profile` still succeeds;
- logo status degrades to `available: false`;
- direct logo GET returns 404;
- tenant/invoice/core operations remain unaffected.

Profile status uses metadata-only storage lookup, so normal profile reads do not load up to 512 KB of logo bytes.

Performance commits:
- `4f694d57`
- `ffc2e787`
- `8a8b8cad`

## Tenant profile integration

`GET /api/v1/tenants/me/profile` and PATCH responses expose only:
- `logo.available`
- `logo.url`

They never expose:
- `logoStorageKey`;
- DB object ids;
- storage implementation details.

Legacy `GET /api/v1/tenants/me` also does not expose `logoStorageKey`.

## Invoice/core compatibility

The existing Phase-2 invoice renderer remains text-first and does not require a logo.

Therefore:
- missing/corrupt/unavailable logo storage cannot block invoice generation;
- existing invoice/tax snapshot authority is unchanged;
- no historical invoice snapshot is rewritten;
- logo remains optional branding metadata.

This satisfies the A03 requirement that logo failure must degrade gracefully rather than become a billing/core-operation dependency.

## Web UI

A real Owner-only Web Business Profile surface is now available at:
- `/dashboard/business-profile`

It uses only live backend APIs.

Features:
- business identity/contact/address/timezone/locale edit;
- logo status;
- authenticated logo preview;
- PNG/JPEG upload;
- 512 KB client precheck;
- replace;
- remove;
- loading/error/success states;
- read-only behavior for manually navigated non-Owner users;
- no mock/fallback business data.

Navigation:
- Settings → Business Profile
- Owner-only sidebar visibility

Commits:
- `9579f62a` — business profile + logo UI
- `9259415d` — Owner settings navigation
- `795f1f0b` — dashboard title metadata

## Mobile parity

Mobile has the typed real API contract:
- profile read/update;
- logo upload;
- logo remove.

No native image-picker dependency was added in A03 because the current mobile package does not include a safe image/document picker and adding one without a generated lock/native verification would increase deployment risk.

Per the P2B-05A catalog, remaining Mobile profile/session UI completion is retained for **A07**.

Commit:
- `31079eb3` — mobile logo API parity

## Focused automated coverage committed

Unit:
- `backend/tests/unit/tenant-logo.p2b05a.test.ts`

Integration:
- `backend/tests/integration/tenant-logo.p2b05a.integration.test.ts`

Coverage includes:
- valid PNG;
- corrupted PNG;
- oversized payload;
- configured storage write failure → 503;
- initial no-logo profile state;
- upload;
- binary retrieval;
- Owner-only upload/delete;
- Manager read allowed;
- cross-tenant isolation;
- tenant-id spoof rejection;
- unsupported MIME;
- replacement cleanup;
- missing backing object degradation;
- delete;
- repeat delete idempotency;
- hidden storage key.

The new tests are registered in the actual suite aggregators.

Interrupted malformed source/test files were repaired in:
- `1429e2fb`
- `aea62768`
- `3321c3fa`
- `96eb3219`

## Local QA plan retained

Later local QA should run:
- Prisma validate/generate;
- migration on fresh DB and Phase-2-shaped DB;
- backend lint/compile;
- unit suite;
- integration suite;
- Web production build;
- manual Web upload/replace/delete/preview;
- Mobile A07 profile UI verification after that surface is implemented.

These commands are not claimed as executed in this ChatGPT-led manual review.

## Exit decision

Manual schema/migration/API/storage/security/failure-isolation/Web UI review: **PASS**.

Concrete unresolved A03 P0 defect: **NONE identified after repair and hardening**.

Therefore:
- A03 → **DONE**;
- A04 Plant Metadata + Default Plant Semantics is the next tracker task.
