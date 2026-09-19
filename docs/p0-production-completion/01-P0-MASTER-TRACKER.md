# BrickOps — P0 Production Readiness Master Tracker

Status: **ACTIVE — CLEANED**  
Authoritative working branch: `integration/p0-production-ready`  
Release baseline/current main integration branch: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`  
Final target: PR to `release/phase-2` only after mandatory P0 certification.

Authoritative detailed remaining scope:
`44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`

Latest release re-audit evidence:
`43-RELEASE-PHASE2-P0-TRACKER-REAUDIT.md`

## 1. Tracker rule

This tracker contains only:

- what is already DONE;
- what was already delivered and must **not** be rebuilt;
- what is genuinely still required for P0.

Old task catalogues are historical/reference material. An old task ID is not executable unless it is listed as active here or in doc 44.

## 2. DONE on the integration branch

| ID | Completed result | Status |
|---|---|---|
| N07 | Notifications final security/concurrency/E2E certification | DONE |
| A01 | Own-session visibility/revocation/logout security | DONE |
| A02 | Tenant business profile/timezone/locale | DONE |
| A03 | Tenant logo storage/API/Web profile UI | DONE |
| A04 | Plant metadata + deterministic default-plant semantics | DONE |

Evidence:
- N07: `36-N07-NOTIFICATION-FINAL-CERTIFICATION.md`
- A01: `39-A01-SESSION-CERTIFICATION.md`
- A02: `40-A02-TENANT-PROFILE-CERTIFICATION.md`
- A03: `41-A03-TENANT-LOGO-CERTIFICATION.md`
- A04: `42-A04-PLANT-METADATA-DEFAULT-CERTIFICATION.md`

Also completed and historical, not active tasks:
- INT-00…INT-13 consolidation;
- N00…N06 implementation;
- A00 baseline reconciliation.

## 3. Already delivered / present — DO NOT REIMPLEMENT

### From release/phase-2

The following are removed from development tracking:

- **A06 reimplementation** — existing persisted onboarding status + backend status API + Web/Mobile resume/routing already provide the canonical onboarding core. A07 only needs regression certification.
- **P2C-11** — plan entitlements, usage metering, tenant analytics.
- **P2C-12 / P2C-12.2** — multi-plant responsibility, owner monitoring, multi-plant creation/management.
- **Customer Statement baseline** — statement service, PDF endpoint, Web statement and Mobile server-PDF download/share already exist.
- **Invoice/native share baseline** — invoice PDF, Web download and Mobile authenticated PDF share already exist.
- Existing production create/recipe/material-consumption/cost/stock-ledger functionality is authoritative and must not be rebuilt by D00-D08.

### Already consolidated on the integration branch

Do not rebuild:

- unified statement export/itemization/multi-page PDF/Web-Mobile parity implementation;
- P2C-02 invoice/statement/reminder/payment-receipt share implementation across backend/Web/Mobile.

Only the residual hardening/certification tasks listed below remain.

## 4. Mandatory active work

### Auth / Tenant / Plant

| ID | Task | Status |
|---|---|---|
| A05 | Active-plant invalidation/reselection/access-removal safety certification + concrete gap fixes only | VERIFYING |
| A07 | Final Auth/Tenant/Plant/existing-Onboarding Web/Mobile/security regression | PENDING |

### Production Operations

| IDs | Scope | Status |
|---|---|---|
| D00–D08 | Machine/Shift → structured references → variance/cost → reversal/correction → reports → final certification | PENDING |

### Customer Statement residual

| ID | Task | Status |
|---|---|---|
| CS-R01 | Plant/RBAC + date/large-document + Unicode/document hardening | PENDING |
| CS-R02 | Final financial/Web/Mobile parity and regression certification | PENDING |

### Curing & Ready Stock

| IDs | Scope | Status |
|---|---|---|
| C01-01…C01-08 | Curing config/lot/posting/readiness/loss/reversal-sales safety/Web-Mobile/certification | BLOCKED by D08 |

### Customer Communication residual

| ID | Task | Status |
|---|---|---|
| W-R01 | Inherit central statement/invoice authorization + document hardening | BLOCKED by CS-R01 |
| W-R02 | Final Web/Mobile communication certification | BLOCKED by W-R01/CS-R02 |

### Referral / Promotions / Subscription Credits

| IDs | Scope | Status |
|---|---|---|
| R03-01…R03-09 | Referral rules/binding/qualification/credit ledger/billing/promos/UX/admin/certification | PENDING |

### Adoption

| IDs | Scope | Status |
|---|---|---|
| AD05-01…AD05-08 | Adoption projection/milestones/activity/activation/reconciliation/UX/admin/certification | BLOCKED by A07 |

### Acquisition Attribution

| IDs | Scope | Status |
|---|---|---|
| AC04-01…AC04-05, AC04-07…AC04-08 | Attribution/capture/campaign/partner/activation/admin reporting/certification | BLOCKED by R03-09 + AD05-08 |

### Minimum Contextual Help

| IDs | Scope | Status |
|---|---|---|
| H07-00…H07-04 | Help registry/topics/Web-Mobile reader/safe lookup/certification | PENDING |

### Customer Support

| IDs | Scope | Status |
|---|---|---|
| SUP10-01…SUP10-08, SUP10-10…SUP10-12 | Tickets/messages/attachments/diagnostics/AI/human/realtime/callback/UX/console/certification | BLOCKED by H07-04; N07 already DONE |

### Final release certification

| ID | Task | Status |
|---|---|---|
| REL00 | Mandatory scope/evidence closure | BLOCKED |
| REL01 | DB migration + tenant/plant/security/integrity certification | BLOCKED |
| REL02 | Combined backend/Web/Mobile regression including existing P2C-11/P2C-12 | BLOCKED |
| REL03 | Production release-candidate review for PR to release/phase-2 | BLOCKED |

## 5. Mandatory active task count after cleanup

| Track | Count |
|---|---:|
| Auth/Tenant/Plant | 2 |
| Production Operations | 9 |
| Customer Statement residual | 2 |
| Curing/Ready Stock | 8 |
| Customer Communication residual | 2 |
| Referral/Credits/Promotions | 9 |
| Adoption | 8 |
| Acquisition | 7 |
| Contextual Help | 5 |
| Customer Support | 11 |
| Final Release Certification | 4 |
| **Total mandatory active** | **67** |

Current state:

- **1 VERIFYING:** A05
- **66 remaining mandatory tasks:** pending/blocked by dependencies
- **5 explicit completed certification/development tasks:** N07 + A01-A04
- historical consolidation and Phase-2-delivered capabilities are intentionally excluded from both the active and pending counts.

Do not use the old “92 tasks / 87 pending” number anymore.

## 6. Removed non-development / optional tasks

These must not inflate mandatory P0 tracking:

### Pure gate/baseline tasks removed

- C01-00
- R03-00
- AD05-00
- AC04-00
- SUP10-00
- old CS00 baseline audit
- old W00 baseline audit

Their checks are embedded in the real active tasks.

### Not required / conditional

- old W05 Order/Challan sharing — NOT_REQUIRED while source domains are absent;
- AC04-06 Partner Reward Status — optional commercial slice, not mandatory P0 unless explicitly approved;
- SUP10-09 screen-sharing/provider assisted-access — optional, not mandatory P0 unless explicitly approved.

## 7. Dependency graph

```text
A05 → A07 → AD05-01…08 ───────────┐
                                   ├→ AC04-01…05,07…08
R03-01…09 ────────────────────────┘

D00 → D01 → D02/D03 → D04 → D05 → D06/D07 → D08
D08 → C01-01…08

CS-R01 → CS-R02
CS-R01 → W-R01
CS-R02 + W-R01 → W-R02

H07-00…04 → SUP10-01…08,10…12
N07 DONE ───→ SUP10 notification integration

all mandatory tracks → REL00 → REL01/REL02 → REL03
```

Independent tasks may proceed only when their prerequisites are satisfied. Work one bounded task at a time and commit immediately.

## 8. Recommended next execution order

1. Finish **A05 verification** and record certification.
2. Complete **A07**.
3. Start **D00** and continue Production through D08.
4. In independent bounded slices, progress:
   - CS-R01 → CS-R02;
   - R03-01;
   - H07-00.
5. After D08: C01.
6. After A07: AD05.
7. After R03 + AD05: AC04.
8. After H07: SUP10.
9. After statement security: W-R01 → W-R02.
10. REL00 → REL03.
11. Only then open PR `integration/p0-production-ready → release/phase-2`.

## 9. Definition of Done

P0 is release-ready only when:

- every one of the 67 mandatory active tasks is DONE or explicitly removed with new evidence;
- no unresolved P0 stock, ledger, billing, financial, security, privacy, document, notification, offline or cross-platform defect remains;
- P2C-11/P2C-12 existing release behavior passes final regression;
- populated-DB migrations are safe;
- final release certification REL00-REL03 is complete.

No CI setup. No GitHub workflow changes.
