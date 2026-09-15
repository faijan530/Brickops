# P2A-E13 — QA Report Template

> Complete this file (or a copy of it) with **actual** results for the tested commit. Do not pre-mark PASS.

## 1. Test identity

- Tested branch: `feature/p2a-e13-professional-invoice-billing-documents`
- Tested commit SHA:
- Tester:
- Date/time:
- OS:
- Node version:
- npm version:
- PostgreSQL version/provider:
- Browser/version:
- Android device/emulator/version if used:
- Database: local/disposable QA only? YES / NO
- Working tree clean? YES / NO

## 2. Environment notes

- Backend URL:
- Frontend URL:
- Mobile API URL:
- Migration applied:
- Known baseline issues before E13 testing:

## 3. Automated command evidence

| Area | Command | Result | Key evidence / failure | Fix commit if any | Retest result |
|---|---|---|---|---|---|
| Backend | `npm run prisma:check` | NOT RUN | | | |
| Backend | `npm run lint` | NOT RUN | | | |
| Backend | `npm run test:unit` | NOT RUN | | | |
| Backend | `npm run test:integration` | NOT RUN | | | |
| Backend | `npm run test:e2e` | NOT RUN | | | |
| Backend | `npm run build:compile` | NOT RUN | | | |
| Frontend | `npm test` | NOT RUN | | | |
| Frontend | `npm run build` | NOT RUN | | | |
| Frontend | `npm run lint` if runnable | NOT RUN | | | |
| Mobile | `npm run verify` | NOT RUN | | | |

## 4. Manual scenario evidence

Use `P2A-E13-LOCAL-QA-PLAYBOOK.md` for steps and expected behavior.

| Scenario ID | Status | Evidence / notes | Defect/fix commit | Retest |
|---|---|---|---|---|
| E13-PROFILE-P01 | NOT RUN | | | |
| E13-PROFILE-P02 | NOT RUN | | | |
| E13-PROFILE-P03 | NOT RUN | | | |
| E13-PROFILE-P04 | NOT RUN | | | |
| E13-PROFILE-N01 | NOT RUN | | | |
| E13-PROFILE-N02 | NOT RUN | | | |
| E13-PROFILE-N03 | NOT RUN | | | |
| E13-PROFILE-N04 | NOT RUN | | | |
| E13-PROFILE-N05 | NOT RUN | | | |
| E13-PROFILE-N06 | NOT RUN | | | |
| E13-SNAP-P01 | NOT RUN | | | |
| E13-SNAP-P02 | NOT RUN | | | |
| E13-DOC-P01 | NOT RUN | | | |
| E13-DOC-P02 | NOT RUN | | | |
| E13-DOC-P03 | NOT RUN | | | |
| E13-DOC-P04 | NOT RUN | | | |
| E13-DOC-P05 | NOT RUN | | | |
| E13-DOC-P06 | NOT RUN | | | |
| E13-DOC-P07 | NOT RUN | | | |
| E13-DOC-P08 | NOT RUN | | | |
| E13-DOC-P09 | NOT RUN | | | |
| E13-PDF-P01 | NOT RUN | | | |
| E13-PDF-P02 | NOT RUN | | | |
| E13-PDF-P03 | NOT RUN | | | |
| E13-PDF-P04 | NOT RUN | | | |
| E13-PDF-P05 | NOT RUN | | | |
| E13-SUM-P01 | NOT RUN | | | |
| E13-SUM-P02 | NOT RUN | | | |
| E13-SUM-P03 | NOT RUN | | | |
| E13-SUM-P04 | NOT RUN | | | |
| E13-SUM-P05 | NOT RUN | | | |
| E13-SUM-N01 | NOT RUN | | | |
| E13-SUM-N02 | NOT RUN | | | |

## 5. Security / authorization evidence

| Check | Status | Evidence |
|---|---|---|
| Tenant B cannot view Tenant A invoice | NOT RUN | |
| Tenant B cannot download Tenant A PDF | NOT RUN | |
| Plant/data-scope restrictions enforced | NOT RUN | |
| Unauthorized role cannot edit invoice profile | NOT RUN | |
| ID tampering is rejected | NOT RUN | |
| Terms/notes HTML/script injection does not execute | NOT RUN | |

## 6. Historical/regression invariants

Record before/after representative values.

| Invariant | Before | After | Status |
|---|---:|---:|---|
| Historical invoice subtotal | | | NOT RUN |
| Historical taxable amount | | | NOT RUN |
| Historical GST amount | | | NOT RUN |
| Historical grand total | | | NOT RUN |
| Historical paid amount | | | NOT RUN |
| Historical due amount | | | NOT RUN |
| Customer ledger closing balance | | | NOT RUN |
| Inventory quantity/cost | | | NOT RUN |
| Payment/cashier total | | | NOT RUN |

## 7. Defect log

| ID | Severity | Scenario | Root cause | Fix | Retest | Status |
|---|---|---|---|---|---|---|
| | | | | | | |

Severity guide:
- **P0:** security/data corruption/financial corruption/cross-tenant leak/blocker
- **P1:** core invoice/profile/PDF function wrong or unusable
- **P2:** material UX/layout issue with workaround
- **P3:** minor cosmetic/non-blocking issue

## 8. PDF/print visual evidence

Attach/save evidence for at least:
- GST intra-state
- GST inter-state
- non-GST
- no-logo header
- partial payment
- long name/address
- multi-page/long-content case if current sale structure supports it

Confirm:
- app chrome absent
- A4 not clipped
- web/print/PDF numbers identical

## 9. Final release-gate decision

- [ ] All applicable automated gates passed
- [ ] P0 defects open = 0
- [ ] P1 defects open = 0
- [ ] Seller snapshot immutability passed
- [ ] Customer snapshot immutability passed
- [ ] Cross-tenant security passed
- [ ] Historical financial invariants passed
- [ ] GST V2 regression passed
- [ ] Invoice summaries across pagination/filters passed
- [ ] PDF/print parity passed
- [ ] No-logo rendering passed
- [ ] No CI/GitHub Actions changes introduced

### Final status

`NOT RUN / NOT READY / READY FOR REVIEW`

### Final notes

Describe any deliberately deferred P2/P3 issue, exact reason, and whether it is outside the P2A-E13 acceptance contract.