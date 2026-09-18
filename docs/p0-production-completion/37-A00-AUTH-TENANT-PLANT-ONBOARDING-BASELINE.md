# A00 — P2B-05A Consolidated Auth / Tenant / Plant / Onboarding Baseline

Status: **DONE — source/static reconciliation**

Branch: `integration/p0-production-ready`

Purpose: record the exact consolidated implementation so A01–A07 do not rebuild functionality already present.

## Baseline matrix

| Area | Status | Existing authority / evidence | Remaining P0 gap |
| --- | --- | --- | --- |
| JWT access + refresh sessions | PARTIAL | `Session`, AuthService login/refresh/logout, JWT middleware | Own-session management missing; logout ownership unsafe; activePlant lifecycle incomplete |
| Password recovery | PRESENT | P2A-E12 recovery service/repository + integration tests | Preserve behavior; integrate shared session revocation helper without regression |
| Tenant registration | PRESENT | `TenantRepository.createBusinessAccount` transaction | No duplicate work |
| Tenant read profile | PARTIAL | `GET /api/v1/tenants/me` | Business profile fields/settings mutation missing |
| Tenant logo | MISSING | No storage key/API/profile UI | A03 |
| Plant create/list/update | PRESENT/PARTIAL | Plant routes/service/repository + P2C-12 tests | Metadata/default semantics/inactivation session safety incomplete |
| Responsible person | PRESENT | `responsibleUserId`, Owner-only mutation, same-tenant active-user guard, membership upsert | Preserve as authoritative responsibility field |
| Default plant | PARTIAL | `Plant.isDefault`; onboarding first plant sets default | No dedicated set-default API; normal plant creation/default lifecycle incomplete |
| Operational plant scope | PRESENT/PARTIAL | `resolveOperationalPlantScope` makes Owner tenant-wide and non-owner membership-scoped | Session activePlant still needs centralized validity/reselection semantics |
| Onboarding persistence | PARTIAL | `OnboardingStatus` + status API + first-plant/default-master transactions | Coarse progress model; richer canonical resume/backfill missing |
| Web/Mobile completion | PARTIAL | Existing onboarding/product clients | A07 after backend contracts |
| Security/E2E certification | PARTIAL | password recovery, P2C-12 plant tests, onboarding tests | Session BOLA, active-plant invalidation, new profile/default/onboarding flows |

## Auth/session — existing behavior

### Present
`Session` already stores:
- tenantId;
- userId;
- refreshTokenId;
- status;
- ipAddress;
- userAgent;
- activePlantId;
- expiresAt;
- createdAt / updatedAt;
- revokedAt.

Auth endpoints already exist for:
- register;
- login;
- forgot password;
- reset password;
- logout;
- refresh.

Refresh rejects:
- missing/revoked/expired sessions;
- inactive/deleted tenant;
- inactive/deleted user.

Password reset already revokes **all ACTIVE sessions** in the same reset transaction.

Existing P2A-E12 integration coverage proves:
- enumeration-safe recovery;
- serialized open request;
- hashed recovery secret/code;
- single-use/stale challenge behavior;
- reset revokes all sessions;
- old access/refresh token fails;
- old password fails;
- new password succeeds.

### Partial / missing
There are no:
- `GET /api/v1/auth/sessions`;
- `POST /api/v1/auth/sessions/:id/revoke`;
- `POST /api/v1/auth/sessions/revoke-others`.

Current logout calls `revokeSessionById(sessionId)` with only the body-supplied session id. The repository does not scope the update to authenticated tenant/user.

**A01 must replace this with an ownership-scoped shared session service while preserving password-reset revoke-all semantics.**

## Active plant — important security baseline

### Existing protections
`jwtAuthMiddleware`:
- validates JWT signature;
- requires active DB Session;
- requires active tenant/user;
- detects role-name mismatch;
- if JWT contains `activePlantId`, requires an active `UserPlant` membership.

`resolveOperationalPlantScope`:
- requires active user;
- considers only active UserPlant membership to active/non-deleted plants;
- Owner is explicitly tenant-wide;
- non-owner is membership-scoped.

### Confirmed gaps
Login accepts optional `activePlantId` and writes/signs it without first validating:
- plant belongs to the tenant;
- plant is ACTIVE/not deleted;
- non-owner membership.

Refresh signs the stored `session.activePlantId` without reconciling current plant/membership state first.

JWT middleware's activePlant membership check does not currently require:
- matching session tenant in the membership query;
- active/non-deleted Plant in the membership query.

It also checks the JWT plant claim rather than treating the DB Session's current plant as the canonical mutable value.

Plant/user access changes do not yet consistently invalidate/reselect affected Session.activePlantId values.

These are **A05**, not A00 behavior changes.

## Tenant profile baseline

Current `Tenant` authoritative fields:
- businessName;
- businessType;
- gstin;
- status;
- timestamps/soft delete.

Current `GET /api/v1/tenants/me` returns Tenant plus active Owner summary.

Missing P2B-05A profile/settings fields:
- legalName;
- business address;
- state;
- district;
- pincode;
- tenant contact mobile/email;
- defaultTimezone;
- defaultLocale;
- structured logo storage key.

No PATCH profile endpoint exists.

Therefore:
- **A02 is required**;
- **A03 is required**.

## Plant baseline

Current fields:
- name;
- address;
- state;
- district;
- mobile;
- isDefault;
- status;
- responsibleUserId;
- soft delete/timestamps.

Existing behavior:
- POST create is transactional with UserPlant + audit;
- plan plant quota is checked under an advisory transaction lock;
- Owner/Manager can create;
- Owner sees tenant-wide plants;
- non-owner list is membership-scoped;
- Manager update is limited to an accessible plant;
- responsibility change is Owner-only;
- responsible user must be active, non-deleted, same tenant;
- assigning responsibility grants/reactivates UserPlant access;
- responsible staff cannot be deactivated or lose required membership until responsibility is cleared/reassigned.

Existing P2C-12 integration tests cover:
- multiple plant creation;
- plan-limit rollback/no partial data;
- tenant spoof resistance;
- Owner tenant-wide visibility;
- non-owner scope;
- responsibility authorization;
- cross-tenant/inactive/deleted assignee rejection;
- responsible-user deactivation/membership guards.

Missing:
- latitude/longitude;
- plant timezone;
- dedicated set-default endpoint;
- deterministic default behavior when default plant is inactivated;
- active-session reconciliation when plant is inactivated/access removed.

Therefore:
- metadata/default work remains **A04**;
- session invalidation/reselection remains **A05**.

## Onboarding baseline

Current persisted model:
- plantSetupCompleted;
- masterSetupCompleted;
- completed;
- nextStep = PLANT_SETUP / MASTER_SETUP / COMPLETED.

Current APIs:
- `POST /api/v1/onboarding/plant`;
- `POST /api/v1/onboarding/masters/defaults`;
- `GET /api/v1/onboarding/status`.

First-plant transaction currently:
- rejects duplicate active plant name;
- clears previous creator memberships;
- clears old default flag;
- creates first/default plant;
- creates active UserPlant membership;
- marks PLANT_SETUP complete;
- updates all creator ACTIVE sessions to that plant.

Default-master transaction:
- idempotently seeds selected BrickSize/Unit/MaterialType/ExpenseCategory defaults;
- marks onboarding completed.

Existing onboarding integration/E2E tests prove the basic:
`registration → first plant → default masters → COMPLETED → later login resumes completed state`.

### Remaining
The persisted model does not explicitly represent:
- BUSINESS_CREATED;
- FIRST_PLANT_CREATED as a canonical named state;
- MASTER_DATA_READY;
- OPTIONAL_OPENING_BALANCE;
- richer resume/backfill/version semantics.

A06 must extend/backfill additively and must not regress already-completed tenants.

## Test evidence already present

- `backend/tests/integration/password-recovery.p2ae12.integration.test.ts`
- `backend/tests/integration/password-recovery-stale-flow.p2ae12.integration.test.ts`
- `backend/tests/integration/multi-plant-creation.p2c12.integration.test.ts`
- `backend/tests/integration/multi-plant-responsibility.p2c12.integration.test.ts`
- `backend/tests/integration/onboarding.service.test.ts`
- `backend/tests/e2e/onboarding.flow.test.ts`

A01–A07 must add coverage only for the missing contracts.

## A01–A07 final remaining scope

### A01
Implement own-session list/revoke/revoke-others and fix logout ownership using one shared session-management boundary. Reuse reset-password revoke-all behavior.

### A02
Extend tenant profile/settings and add owner-authorized GET/PATCH contract.

### A03
Add safe optional tenant logo storage boundary/API/UI.

### A04
Add plant coordinates/timezone and production-safe default-plant semantics/API.

### A05
Centralize activePlant validation/reconciliation for login/refresh/request scope and plant/access inactivation.

### A06
Add richer canonical onboarding progress/resume/backfill while preserving current completed tenants.

### A07
Add missing Web/Mobile surfaces and run combined security/E2E/migration certification.

## Result

**A00 PASS.**

No functionality was changed in A00. The consolidated branch now has a precise non-duplicate scope for A01–A07.
