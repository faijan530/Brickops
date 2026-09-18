# BrickOps — ALL P0 Production Completion Master Tracker

Status: ACTIVE  
Authoritative working branch: `integration/p0-production-ready`  
Created from: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`  
Final target: PR back to `release/phase-2` only after full P0 certification.

## 1. Program policy

For this program `release/phase-2` is treated as the current main integration branch. `master` is intentionally ignored until later reconciliation.

All existing P0 code is first consolidated into this one branch. Then every remaining task is implemented on this same branch using tiny, immediately committed changes.

No old P0 feature branch remains an active development branch after consolidation.

## 2. Stage A — Mandatory consolidation first

| ID | Task | Status | Evidence |
|---|---|---|---|
| INT-00 | Create integration/p0-production-ready from current release/phase-2 | DONE | base fe468f426923d04e36dcaf486efc9f0fb286fdad |
| INT-01 | Install authoritative tracker + full PRD/DLD pack | DONE | 20/20 required docs present; all 114 executable task IDs mapped to testing rows; single-branch consistency audit PASS |
| INT-02 | Re-audit/freeze all historical P0 source branches | DONE | audit commit 29b5dd3f; Customer Statement CLEAN_AHEAD, Notifications/WhatsApp DIVERGED, P2C-11/12 ALREADY_CONTAINED |
| INT-03 | Merge unified Customer Statement/PDF branch | DONE | PR #45 merged as 2991e431; source now 0 commits ahead; manual diff/source/test review PASS; no CI/workflow used |
| INT-04 | Verify integrated Customer Statement baseline | DONE | manual audit 19-INT04; period-scoped advance defect fixed in aef187b9/e79146cf/52511c09; no CI/workflow |
| INT-05 | Controlled merge of stale Notifications branch | DONE | controlled port complete; PR #46 closed unmerged; audit 20-INT05; forward migration 20260918160000; no CI/workflow |
| INT-06 | Notifications semantic integration audit | DONE | audit 21-INT06; targeting/token/pagination/deep-link/urgent-policy fixes committed; no CI/workflow |
| INT-07 | Controlled merge of stale WhatsApp/Communication branch | DONE | controlled port complete; all 28 PR #47 files accounted for; PR closed unmerged; audit 22-INT07; no CI/workflow |
| INT-08 | WhatsApp semantic integration audit | DONE | audit 23-INT08; current-balance/filename/PDF-text/branding/zero-due fixes committed; shared source auth+Unicode gaps carried forward; no CI/workflow |
| INT-09 | Verify P2C-11 already contained; do not re-merge | DONE | feature head fully contained (integration +480/-0); audit 24-INT09; runtime periodic enforcement still OFF by default; no CI/workflow |
| INT-10 | Verify P2C-12 already contained; do not re-merge | DONE | feature head fully contained (+287/-0); responsibility assignee defect fixed c7e35a96 + test 43fd163d + Web b080262f; audit 25-INT10; no CI/workflow |
| INT-11 | Search for any other unique already-developed P0 work | DONE | audit 26-INT11; no additional safe P0 branch merge required; Sales Edit excluded by immutable-sale authority; stale profile branches are reference only; no CI/workflow |
| INT-12 | Combined consolidated baseline verification | DONE | manual/static audit 27-INT12; branch +198/-0 vs release; branding + Owner-scope consolidation defects fixed; executable suites not run here; no CI/workflow |
| INT-13 | Declare P0_CONSOLIDATED_BASELINE_READY | DONE | declaration 28-INT13; Stage-A evidence complete at manual/static level; historical branches frozen; final executable release gate remains REL01/REL02 |

No new implementation task below should begin before INT-13 unless the user explicitly changes sequencing.

Detailed instructions: `02-INTEGRATION-CONSOLIDATION-TASKS-PRD-DLD.md`.
Mandatory testing for every task: `15-PER-TASK-TESTING-VERIFICATION-MATRIX.md`.
Mandatory low-reasoning workflow: `16-LOW-REASONING-AGENT-RUNBOOK.md`.
Source/dependency authority: `17-SOURCE-AUTHORITY-DEPENDENCY-MAP.md`.

## 3. Stage B — P0 prerequisite/completion modules

### P2A-05 Notifications
| ID | Task | Status |
|---|---|---|
| N00 | Post-consolidation notification baseline audit | IN_PROGRESS |
| N01 | Notification schema/API baseline hardening | BLOCKED |
| N02 | Web bell/center/preferences/SSE certification | BLOCKED |
| N03 | Mobile notification center/push/deep-link certification | BLOCKED |
| N04 | Durable NotificationOutbox + enqueue boundary | BLOCKED |
| N05 | NotificationDelivery + retry worker + provider boundary | BLOCKED |
| N06 | Scheduled/actionable evaluators + stale-event suppression | BLOCKED |
| N07 | Final P2A-05 security/concurrency/E2E certification | BLOCKED |

### P2B-05A Auth/Tenant/Plant/Onboarding
| ID | Task | Status |
|---|---|---|
| A00 | Reconcile already-implemented scope on consolidated branch | NOT_STARTED |
| A01 | Own-session visibility + revoke/revoke-others | BLOCKED |
| A02 | Tenant business profile + timezone/locale/settings | BLOCKED |
| A03 | Tenant logo storage/API/UI | BLOCKED |
| A04 | Plant metadata + default plant semantics | BLOCKED |
| A05 | Active-plant invalidation/reselection + inactivation safety | BLOCKED |
| A06 | Onboarding progress/resume completion | BLOCKED |
| A07 | UI/security/E2E/regression certification | BLOCKED |

### P2B-05D Production Completion
| ID | Task | Status |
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

## 4. Stage C — Live P0 Customer Statement/PDF

| ID | Task | Status |
|---|---|---|
| CS00 | Post-consolidation statement baseline audit | NOT_STARTED |
| CS01 | Authoritative export dataset | BLOCKED |
| CS02 | Production PDF layout/content/identity | BLOCKED |
| CS03 | Security/large-statement/HTTP hardening | BLOCKED |
| CS04 | Web download/print parity | BLOCKED |
| CS05 | Mobile same-endpoint download/share parity | BLOCKED |
| CS06 | Financial/date/transport/itemization regression | BLOCKED |
| CS07 | Final unified statement certification | BLOCKED |

## 5. Stage D — Phase 2C P0 modules

### P2C-01 Curing & Ready Stock
C01-00…C01-08 are BLOCKED until INT-13 and P2B-05D completion.

### P2C-02 WhatsApp/Customer Communication
W00…W07 are BLOCKED until INT-13. W03 Statement Sharing additionally depends on CS07.

### P2C-03 Referral/Credits
R03-00…R03-09 are BLOCKED until INT-13.

### P2C-05 Adoption
AD05-00…AD05-08 are BLOCKED until INT-13 and A07.

### P2C-04 Acquisition
AC04-00…AC04-08 are BLOCKED until INT-13, R03-09 and AD05-08.

### Minimum P2C-07 Support Knowledge Prerequisite
H07-00…H07-04 are BLOCKED until INT-13.

### P2C-10 Support
SUP10-00…SUP10-12 are BLOCKED until INT-13, N07 and H07-04.

### Already delivered
- P2C-11 Plan Entitlements/Usage/Tenant Analytics — already in release baseline; no duplicate implementation.
- P2C-12 Multi-Plant Responsibility/Owner Monitoring — already in release baseline; no duplicate implementation.

## 6. Dependency graph after consolidation

```text
INT-13
 ├─ N00…N07 ────────────────┐
 ├─ A00…A07 → AD05… ────────┼→ AC04…
 ├─ D00…D08 → C01…          │
 ├─ CS00…CS07 → W03         │
 ├─ W00…W07                 │
 ├─ R03…R03-09 ─────────────┘
 └─ H07… + N07 → SUP10…
```

Independent tasks may be selected after INT-13, but only one task is executed/committed at a time on this branch.

## 7. Stage E — Final combined certification

| ID | Task | Status |
|---|---|---|
| REL00 | Confirm every required P0 task DONE/NOT_REQUIRED with evidence | BLOCKED |
| REL01 | DB migration + tenant/plant/security/integrity certification | BLOCKED |
| REL02 | Combined backend/web/mobile regression & E2E | BLOCKED |
| REL03 | Production release-candidate review for PR to release/phase-2 | BLOCKED |

## 8. All-P0 Definition of Done

P0 is complete only when:
- INT-00…INT-13 DONE;
- N00…N07 DONE;
- A00…A07 DONE;
- D00 DONE or NOT_REQUIRED, D01…D08 DONE;
- CS00…CS07 DONE;
- C01-00…C01-08 DONE;
- W00…W07 DONE;
- R03-00…R03-09 DONE;
- AD05-00…AD05-08 DONE;
- AC04-00…AC04-08 DONE;
- H07 prerequisite DONE;
- SUP10-00…SUP10-12 DONE;
- P2C-11/P2C-12 regression evidence valid;
- REL00…REL03 DONE;
- no unresolved P0 migration, data-integrity, security, billing, stock, financial, notification, document-parity, support/privacy or cross-platform defect remains.

Then and only then:
`integration/p0-production-ready → PR → release/phase-2`.


## 9. Mandatory evidence for every DONE task

Use the evidence format from `15-PER-TASK-TESTING-VERIFICATION-MATRIX.md`. Every DONE code task must record implementation commit(s), migration (if any), focused tests, regression tests, static/build checks, security/isolation checks, concurrency/idempotency checks where required, manual verification where required, PASS/FAIL, and known limitations. Missing mandatory evidence means the task remains VERIFYING, not DONE.
