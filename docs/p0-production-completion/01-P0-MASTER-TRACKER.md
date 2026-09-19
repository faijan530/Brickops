# BrickOps — P0 Production Readiness Master Tracker

Status: **ACTIVE — APPROVED SCOPE ONLY**  
Authoritative working branch: `integration/p0-production-ready`  
Release baseline/current main integration branch: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`  
Final target: PR to `release/phase-2` only after approved P0 certification.

Authoritative detailed remaining scope:
`44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`

Scope correction evidence:
`43-RELEASE-PHASE2-P0-TRACKER-REAUDIT.md`

## 1. Approved scope

This integration effort contains only:

1. P2A-05 Notifications & Alerts;
2. P2B-05A Auth / Tenant / Plant / Onboarding;
3. P2B-05D Production Operations;
4. Unified Customer Statement / PDF;
5. P2C-02 WhatsApp / Customer Communication;
6. final combined release certification.

Nothing else is a mandatory task for this branch.

## 2. Explicitly OUT OF SCOPE

Do not plan, implement or block release on:

- P2C-01 Curing / Ready-to-Sell Stock;
- P2C-03 Referral Rewards;
- Promotions / Subscription Credits;
- P2C-04 Acquisition Attribution / Campaign / Partner;
- P2C-05 Trial Activation / Adoption;
- P2C-07 Contextual Help;
- P2C-10 Customer Support / Assisted Service.

Older documents for these modules are historical only.

## 3. DONE

| ID | Completed result | Status |
|---|---|---|
| N07 | Notifications final security/concurrency/E2E certification | DONE |
| A01 | Own-session visibility/revocation/logout security | DONE |
| A02 | Tenant business profile/timezone/locale | DONE |
| A03 | Tenant logo storage/API/Web profile UI | DONE |
| A04 | Plant metadata + deterministic default-plant semantics | DONE |

Historical/completed and not active:
- INT-00…INT-13 consolidation;
- N00…N06 Notifications implementation;
- A00 baseline reconciliation.

## 4. Already delivered — DO NOT REIMPLEMENT

### release/phase-2

- P2C-11 plan entitlements / usage metering / tenant analytics;
- P2C-12 / P2C-12.2 multi-plant responsibility / owner monitoring / multi-plant creation;
- canonical persisted onboarding core + Web/Mobile resume;
- Customer Statement baseline service/PDF/Web/Mobile endpoint consumption;
- invoice PDF + Web/Mobile PDF download/share;
- existing production create/recipe/material consumption/cost/stock-ledger behavior.

### integration branch

- full Notifications implementation/certification;
- A01-A04;
- substantial A05 implementation;
- unified statement export/itemization/multi-page PDF/Web-Mobile parity;
- main backend/Web/Mobile WhatsApp/native customer communication implementation.

## 5. ACTIVE mandatory work

### Auth / Tenant / Plant / Onboarding

| ID | Task | Status |
|---|---|---|
| A05 | Active-plant invalidation/reselection/access-removal safety certification + concrete fixes only | VERIFYING |
| A07 | Final Auth/Tenant/Plant/existing-Onboarding Web/Mobile/security regression | PENDING |

A06 reimplementation is NOT_REQUIRED because release already has canonical onboarding status/resume.

### Production Operations

| ID | Task | Status |
|---|---|---|
| D00 | Machine/Shift masters | PENDING |
| D01 | Structured production machine/shift/supervisor/planned-qty references | BLOCKED by D00 |
| D02 | Material variance/process wastage analytics | BLOCKED |
| D03 | Historical direct production cost extension | BLOCKED |
| D04 | Production reversal engine | BLOCKED |
| D05 | Reversal conflict/concurrency/exactly-once hardening | BLOCKED |
| D06 | Correct Entry flow | BLOCKED |
| D07 | Production history/report/alert integration | BLOCKED |
| D08 | Production final certification | BLOCKED |

### Unified Customer Statement / PDF

| ID | Task | Status |
|---|---|---|
| CS-R01 | Statement plant/RBAC/date/large-document/Unicode hardening | PENDING |
| CS-R02 | Final financial + Web/Mobile exact-server-PDF certification | BLOCKED by CS-R01 |

### WhatsApp / Customer Communication

| ID | Task | Status |
|---|---|---|
| W-R01 | Central source-security/document alignment | BLOCKED by CS-R01 |
| W-R02 | Final Web/Mobile WhatsApp/native share certification | BLOCKED by W-R01 + CS-R02 |

### Final release certification

| ID | Task | Status |
|---|---|---|
| REL00 | Approved scope/evidence closure | BLOCKED |
| REL01 | DB migration + tenant/plant/security/integrity certification | BLOCKED |
| REL02 | Combined backend/Web/Mobile regression, including Notifications and touched P2C-11/P2C-12 behavior | BLOCKED |
| REL03 | Production release-candidate review for PR to release/phase-2 | BLOCKED |

## 6. Current count

| Category | Count |
|---|---:|
| Explicit DONE tasks | 5 |
| Mandatory active tasks | 19 |
| Currently VERIFYING | 1 |
| Pending/blocked after current task | 18 |

Do not use the old 92-task or 67-task counts.

Excluded P2C modules do not count as pending work.

## 7. Dependency order

```text
A05 → A07

D00 → D01 → D02/D03 → D04 → D05 → D06/D07 → D08

CS-R01 → CS-R02
CS-R01 → W-R01
CS-R02 + W-R01 → W-R02

A07 + D08 + CS-R02 + W-R02 + Notifications DONE
        → REL00 → REL01/REL02 → REL03
```

## 8. Next work

Current task: **A05 verification**.

After A05:
1. A07;
2. D00-D08;
3. CS-R01 → CS-R02;
4. W-R01 → W-R02;
5. REL00 → REL03.

Independent work may proceed only when explicitly selected and dependency-safe.

## 9. Execution rules

1. Read this tracker.
2. Read doc 44.
3. Verify current implementation before editing.
4. Do not rebuild PRESENT/Phase-2 functionality.
5. Do not execute excluded P2C modules.
6. One bounded active task at a time.
7. Manual/static architect + QA + Web/Mobile review as applicable.
8. No CI and no GitHub workflow changes.
9. Commit immediately after each safe change.
10. Record evidence before marking DONE.

Then and only then:

`integration/p0-production-ready → PR → release/phase-2`
