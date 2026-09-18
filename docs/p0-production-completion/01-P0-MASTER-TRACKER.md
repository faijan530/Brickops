# BrickOps — P0 Remaining Development Tracker

Status: ACTIVE  
Authoritative working branch: `integration/p0-production-ready`  
Base/current main integration branch: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`  
Final target: PR back to `release/phase-2` only after full P0 certification.

## 1. Purpose

This file is the **active development tracker only**.

It intentionally excludes work that is already delivered, already consolidated, or already completed/audited.

Completed evidence remains preserved under `docs/p0-production-completion/` and must not be rebuilt.

### Removed from active development tracking

The following are **not development tasks anymore**:

- INT-00…INT-13 — consolidation completed; evidence: docs 18–28.
- N00…N06 — Notifications implementation tasks completed; evidence: docs 29–35.
- A00 — Auth/Tenant/Plant/Onboarding baseline reconciliation completed; evidence: doc 37.
- P2C-11 — already contained in `release/phase-2`; regression only.
- P2C-12 / P2C-12.2 — already contained in `release/phase-2`; regression only.

Do not recreate any of the above from old feature branches.

## 2. Current branch reality

Live comparison:

```text
release/phase-2
  fe468f426923d04e36dcaf486efc9f0fb286fdad

integration/p0-production-ready
  371+ commits ahead at latest reconciliation
  0 commits behind release/phase-2
```

The integration branch is the sole P0 development source of truth.

## 3. Active P0 development queue

### P2A-05 Notifications & Alerts

| ID | Remaining task | Status |
|---|---|---|
| N07 | Final P2A-05 security/concurrency/E2E certification | DONE |

N00–N06 are complete and removed from active development rows.

### P2B-05A Auth / Tenant / Plant / Onboarding Completion

| ID | Remaining task | Status |
|---|---|---|
| A01 | Own-session visibility + revoke one/revoke others + ownership-safe logout certification | DONE |
| A02 | Tenant business profile + timezone/locale/settings | DONE |
| A03 | Tenant logo storage/API/UI | DONE |
| A04 | Plant metadata + default-plant semantics | BLOCKED |
| A05 | Active-plant validation/reselection + inactivation/access-removal safety | BLOCKED |
| A06 | Canonical onboarding progress/resume/backfill completion | BLOCKED |
| A07 | Web/Mobile/security/E2E/regression certification | BLOCKED |

A01 completion evidence:
- required session endpoints are present;
- shared ownership-scoped session service is present;
- logout uses authenticated session identity, not a body-supplied target;
- staff access/status changes and password reset reuse shared revoke-all behavior;
- inactive-user fresh-login defect fixed in `db152976`;
- focused BOLA/idempotency/current-session/revoke-race coverage added;
- certification: `39-A01-SESSION-CERTIFICATION.md`.

A02 completion evidence:
- additive Tenant business/contact/address/timezone/locale fields;
- forward-only migration with legacy-safe null/default behavior;
- authenticated `GET /api/v1/tenants/me/profile`;
- strict Owner-only `PATCH /api/v1/tenants/me/profile`;
- duplicate GSTIN/security/legacy/snapshot immutability coverage;
- typed Web/Mobile API clients; UI remains A07;
- certification: `40-A02-TENANT-PROFILE-CERTIFICATION.md`.

A03 completion evidence:
- safe PNG/JPEG bounded validation;
- randomized tenant-scoped persistent logo storage;
- authenticated read + Owner-only upload/delete;
- replacement/delete cleanup and missing-object degradation;
- Web Business Profile upload/replace/remove/status UI;
- Mobile real API parity retained for A07 UI completion;
- certification: `41-A03-TENANT-LOGO-CERTIFICATION.md`.

A04 completion evidence:
- additive plant latitude/longitude/timezone;
- migration repairs legacy defaults and enforces one default;
- first-plant/default fallback/reactivation policy is deterministic;
- Owner-only transactional `POST /api/v1/plants/:id/set-default`;
- Web/Mobile shared plant clients extended;
- focused concurrency/security/regression coverage;
- certification: `42-A04-PLANT-METADATA-DEFAULT-CERTIFICATION.md`.

### P2B-05D Production Operations Completion

| ID | Remaining task | Status |
|---|---|---|
| D00 | Machine/Shift master prerequisite slice if still absent | NOT_STARTED |
| D01 | Machine/shift/supervisor/planned-qty production references | BLOCKED |
| D02 | Material variance + process wastage analytics | BLOCKED |
| D03 | Historical direct production cost snapshot extension | BLOCKED |
| D04 | Production reversal transaction engine | BLOCKED |
| D05 | Reversal conflict/concurrency/exactly-once hardening | BLOCKED |
| D06 | Correct Entry flow: reverse + new corrected production | BLOCKED |
| D07 | History filters/reports/dashboard/alerts integration | BLOCKED |
| D08 | Final P2B-05D certification | BLOCKED |

### Unified Customer Statement / PDF

| ID | Remaining task | Status |
|---|---|---|
| CS00 | Reconcile integrated statement implementation against final requirements | NOT_STARTED |
| CS01 | Authoritative export dataset certification/gap closure | BLOCKED |
| CS02 | Production PDF layout/content/plant identity certification | BLOCKED |
| CS03 | Security/large-statement/HTTP hardening | BLOCKED |
| CS04 | Web exact-server-PDF parity | BLOCKED |
| CS05 | Mobile exact-same-endpoint download/share parity | BLOCKED |
| CS06 | Financial/date/transport/itemization regression | BLOCKED |
| CS07 | Final unified statement certification | BLOCKED |

Note: substantial statement implementation is already consolidated on this branch. CS00 must classify PRESENT/PARTIAL/MISSING first; do not rebuild existing statement code.

### P2C-01 Curing & Ready-to-Sell Stock

C01-00…C01-08 remain development work, gated by D08.

### P2C-02 WhatsApp / Customer Communication

W00…W07 remain completion/certification work.

Substantial implementation is already consolidated on this branch. W00 must reconcile current code before any new implementation.

W03 statement sharing additionally depends on CS07.

### P2C-03 Referral Rewards / Promotions / Subscription Credits

R03-00…R03-09 remain development work.

### P2C-05 Trial Activation & Adoption Tracking

AD05-00…AD05-08 remain development work and depend on A07.

### P2C-04 Acquisition Attribution / Campaign / Partner Codes

AC04-00…AC04-08 remain development work and depend on R03-09 + AD05-08.

### Minimum P2C-07 Contextual Help Prerequisite

H07-00…H07-04 remain development work.

Only the minimum support prerequisite slice is P0.

### P2C-10 Customer Support & Assisted Service

SUP10-00…SUP10-12 remain development work and depend on N07 + H07-04.

## 4. Explicit Phase-2 exclusions

These capabilities are already in the `release/phase-2` base and therefore **must not be reimplemented from this tracker**:

### P2C-11 — Plan Entitlements / Usage Metering / Tenant Analytics

- already delivered through PR #36;
- historical feature branch has zero unique commits against release;
- keep only regression evidence in final release certification.

### P2C-12 / P2C-12.2 — Multi-Plant Responsibility / Owner Monitoring / Multi-Plant Creation

- already delivered through PR #41/current Phase-2 code;
- backend, Web and Mobile implementation already exists;
- reopen only a concrete regression or unmet acceptance criterion;
- keep only regression evidence in final release certification.

## 5. Active dependency graph

```text
N07 ───────────────────────────────→ P2C-10
H07-00…H07-04 ────────────────────→ P2C-10

A01 → A02/A03/A04/A05/A06 → A07
A07 ───────────────────────────────→ P2C-05 → P2C-04

D00 → D01…D08 ────────────────────→ P2C-01

CS00…CS07 ────────────────────────→ P2C-02 W03

P2C-03 ───────────────────────────→ P2C-04
```

Independent tracks may progress when they do not violate these gates, but only one bounded task is implemented/verified/committed at a time.

## 6. Recommended next execution order

1. **N07 DONE** — do not add more Notification features unless a concrete defect is found.
2. **A01 DONE** — session management/security certification complete.
3. Continue **A02 → A07**.
4. In parallel only when explicitly selected:
   - D00;
   - CS00;
   - W00;
   - R03-00;
   - H07-00.
5. Then dependency-gated modules:
   - D08 → C01;
   - A07 → AD05 → AC04;
   - R03 → AC04;
   - N07 + H07 → SUP10.
6. Final REL00…REL03 certification.
7. PR `integration/p0-production-ready → release/phase-2`.

## 7. Final release certification

| ID | Remaining task | Status |
|---|---|---|
| REL00 | Confirm every active required P0 task DONE/NOT_REQUIRED with evidence | BLOCKED |
| REL01 | DB migration + tenant/plant/security/integrity certification | BLOCKED |
| REL02 | Combined backend/Web/Mobile regression & E2E, including P2C-11/P2C-12 regression | BLOCKED |
| REL03 | Production release-candidate review for PR to release/phase-2 | BLOCKED |

## 8. Active Definition of Done

The P0 development program is ready for release only when:

- N07 DONE;
- A01…A07 DONE;
- D00 DONE or NOT_REQUIRED and D01…D08 DONE;
- CS00…CS07 DONE;
- C01-00…C01-08 DONE;
- W00…W07 DONE;
- R03-00…R03-09 DONE;
- AD05-00…AD05-08 DONE;
- AC04-00…AC04-08 DONE;
- H07-00…H07-04 DONE;
- SUP10-00…SUP10-12 DONE;
- P2C-11/P2C-12 regression evidence remains valid;
- REL00…REL03 DONE;
- no unresolved P0 data-integrity/security/billing/stock/financial/notification/document/support/privacy/cross-platform defect remains.

Then and only then:

`integration/p0-production-ready → PR → release/phase-2`

## 9. Execution rules

For each active task:

1. Read this tracker.
2. Read the task PRD/DLD.
3. Verify current branch + exact implementation first.
4. Do not rebuild anything already present.
5. One small bounded change at a time.
6. Manual/static review as required by current program policy.
7. Commit immediately after each safe change.
8. Record focused evidence.
9. Update task status.
10. Continue only to the next allowed tracker task.

No CI. No GitHub workflow changes.
