# P2B-05A Auth / Tenant / Plant / Onboarding — Small-Task PRD + DLD Catalog

Execution branch: `integration/p0-production-ready`.

Parent PRD: P2B-05A Authentication, Tenant, Plant & Onboarding Completion.

Do not replace the current JWT/session architecture. Reuse already-implemented password recovery and current multi-plant responsibility/scope work.

---

## A00 — Consolidated Current-State Reconciliation

### PRD
Goal: prevent rebuilding functionality already present in the consolidated branch.

### DLD
After INT-13:
- audit current auth/session/tenant/plant/onboarding schema/routes/services/tests on `integration/p0-production-ready`;
- mark every original P2B-05A requirement PRESENT / PARTIAL / MISSING;
- preserve current password recovery, multi-plant responsibility and plant-scope semantics;
- reconcile any newer fields with the original PRD instead of adding duplicate concepts;
- do not write feature behavior in this task.

### Verification
Document exact endpoints, models, migrations and tests that satisfy existing scope.

### Commit
`docs(auth): reconcile consolidated p2b-05a baseline`

### DoD
The remaining A01–A07 scope contains no duplicate implementation.

---

## A01 — Own Session Visibility & Revocation

### PRD
Add:
- `GET /api/v1/auth/sessions`;
- `POST /api/v1/auth/sessions/:id/revoke`;
- `POST /api/v1/auth/sessions/revoke-others`.

Users manage only their own sessions.

### DLD
Return safe metadata:
- session id;
- createdAt/updatedAt or last activity if available;
- user-agent/device summary;
- activePlantId;
- current-session marker;
- approximate IP only if policy approves.

Rules:
- cannot revoke another user's session by guessed ID;
- revocation is idempotent;
- refresh using revoked session fails;
- staff/user deactivation revokes all active sessions using shared service;
- password reset behavior stays compatible.

Add basic Web/Mobile account session UI only if an existing Account/Security surface exists; otherwise API first and tracker records UI follow-up in A07.

### Tests
BOLA, revoke current/other-own, revoke-others, refresh race, deactivated user.

### DoD
Session security contract is complete and tested.

---

## A02 — Tenant Business Profile / Locale / Timezone

### PRD
Provide tenant owner-managed business identity/settings without mixing full master configuration.

Owned fields:
- legalName optional;
- display/business name;
- address/state/district/pincode;
- mobile/email;
- gstin where compatible with GST module;
- defaultTimezone;
- defaultLocale;
- bounded invoice display settings/reference only if already structured elsewhere.

### DLD
Add/extend:
- `GET /api/v1/tenants/me/profile`;
- `PATCH /api/v1/tenants/me/profile`.

Rules:
- Owner/approved permission only for mutation;
- no arbitrary unvalidated JSON;
- timezone validated against supported policy;
- locale validated against product locale registry;
- profile changes must not rewrite historical invoice snapshots;
- same-tenant only.

### Tests
cross-tenant, invalid timezone/locale, partial update, legacy tenant null fields, GST compatibility.

### DoD
Business profile is server-authoritative and backward compatible.

---

## A03 — Tenant Logo Storage

### PRD
Add safe tenant logo upload/delete for app/invoice identity.

### DLD
Endpoints:
- `POST /api/v1/tenants/me/logo`;
- `DELETE /api/v1/tenants/me/logo`.

Requirements:
- configured object/file storage adapter;
- MIME allow-list;
- max size;
- image validation;
- randomized/storage-safe key;
- no path traversal;
- previous logo cleanup best-effort after successful replacement;
- DB stores storage key, not arbitrary external HTML/JS URL;
- invoice rendering failure to fetch logo must degrade gracefully.

UI:
- upload/remove/status in tenant profile;
- loading/error/preview.

### Tests
invalid type, oversized image, cross-tenant, replacement, delete, storage failure.

### DoD
Logo is safe, optional and does not block invoices/core operations.

---

## A04 — Plant Metadata + Default Plant Semantics

### PRD
Complete optional plant operational metadata.

Fields:
- latitude?;
- longitude?;
- timezone? inherit tenant by default;
- current `responsibleUserId` retained as the authoritative manager/responsibility concept unless product owner explicitly requires a second manager field.

Add:
- `POST /api/v1/plants/:id/set-default`.

### DLD
Rules:
- coordinate range validation;
- responsible user belongs to tenant and has required plant relationship;
- setting default is transactional so one tenant has one default active plant;
- inactive plant cannot become default;
- if default is inactivated, deterministic fallback or explicit no-default state per service rule;
- existing plants remain valid with null new fields.

### Tests
invalid coordinates, cross-tenant responsible user, concurrent set-default, inactive default.

### DoD
Plant metadata/default behavior is deterministic and compatible.

---

## A05 — Active Plant Invalidation, Reselection & Plant Inactivation Safety

### PRD
A stale session must never continue operating on a plant after access is removed or the plant is inactive.

### DLD
Create/reuse one server-side active-plant validation helper used by auth refresh/request scope.

When active plant becomes invalid:
- do not silently grant another plant;
- return explicit reselection-required state OR deterministically choose only according to documented safe policy;
- owner all-plant semantics remain explicit;
- non-owner with zero memberships gets no global access;
- new mutations to inactive plant blocked;
- historical reports may still read inactive plant when authorized.

Plant inactivation:
- permission controlled;
- preserve historical data;
- handle default plant;
- revoke/reselect affected active sessions safely.

### Tests
access removed during active session, plant inactivated while session active/offline, zero memberships, owner behavior.

### DoD
No stale activePlantId authorization gap remains.

---

## A06 — Onboarding Progress & Resume Completion

### PRD
Onboarding must be resumable and use backend status, not client assumptions.

Visible progression:
- BUSINESS_CREATED;
- FIRST_PLANT_CREATED;
- MASTER_DATA_READY;
- OPTIONAL_OPENING_BALANCE;
- COMPLETED.

Opening balance remains optional and owned by its domain.

### DLD
Prefer extending current `OnboardingStatus` additively.

Rules:
- status derived/advanced from authoritative completed operations where practical;
- explicit complete-step command only where a real manual step exists;
- subscription state is not copied into onboarding;
- resume after logout/browser close/mobile restart;
- existing tenants with old onboarding shape are migrated/backfilled safely;
- never regress a completed tenant due only to new optional fields.

### Tests
fresh tenant, partial resume, legacy completed tenant, concurrent step completion, optional opening balance skipped.

### DoD
Web/mobile can render one canonical onboarding status.

---

## A07 — P2B-05A UI + Security + E2E Certification

### PRD
Prove completed account/tenant/plant/onboarding flow.

### DLD
Finish only missing UI surfaces for A01–A06 using real APIs.

Required E2E:
```text
register tenant
→ create first plant
→ update business profile/logo
→ set plant metadata/default
→ create staff/assign plant
→ staff login
→ Owner removes plant access
→ staff next plant operation denied/reselection required
→ forgot/reset password
→ old sessions revoked
→ login with new password
→ onboarding status remains correct
```

Security/regression:
- auth;
- staff/RBAC;
- tenant/plant isolation;
- subscription access;
- offline auth behavior;
- invoices/profile branding;
- current production/sales/customer/vendor plant scoping.

### Exit
No P0 defects, migrations verified against populated DB, module remains on `integration/p0-production-ready` for final combined certification.
