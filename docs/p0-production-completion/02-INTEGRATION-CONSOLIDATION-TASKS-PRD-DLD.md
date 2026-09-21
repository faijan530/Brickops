# P0 Integration Consolidation — Small-Task PRD + DLD

Execution branch: `integration/p0-production-ready`
Base at creation: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`

## Objective

Before any new P0 development, consolidate all useful already-developed P0 code into one current branch based on `release/phase-2`. The result becomes the single source of truth for subsequent tasks.

Historical branches are **code sources only**. They stop being development branches after consolidation.

## Known branch audit at planning time

| Historical branch | Relation to release/phase-2 | Initial handling |
|---|---:|---|
| `feature/customer-statement-unified-pdf` | 23 ahead / 0 behind | clean merge first |
| `feature/p2a-05-notifications-alerts` | 80 ahead / 205 behind | controlled merge + semantic conflict review |
| `feature/p2c-02-whatsapp-sharing` | 37 ahead / 203 behind | controlled merge after statement |
| `feature/p2c-11-plan-usage-analytics` | 0 ahead / already contained | no merge |
| `feature/p2c-12-multi-plant-responsibility-monitoring` | 0 ahead / already contained | no merge |

Re-run comparisons immediately before each merge because branch state can change.

---

## INT-00 — Create Authoritative P0 Branch

### Requirement
Create `integration/p0-production-ready` directly from latest `release/phase-2`.

### Evidence
Created from `fe468f426923d04e36dcaf486efc9f0fb286fdad`.

### Status
DONE.

---

## INT-01 — Install Authoritative Tracker + PRD/DLD Pack

### Requirement
Place the complete `docs/p0-production-completion/` package on the new branch and make this branch/document set authoritative.

### Rules
- all module documents must state that implementation happens on this same branch;
- old notification-branch copies of these docs are historical and must not override them during merge;
- master tracker must include consolidation, all P0 modules, dependencies, completed-module evidence and final certification.

### Verification
List/fetch every expected document from this branch and verify no document instructs agents to create/use a different development branch.

### DoD
Documentation is complete and self-consistent.

---

## INT-02 — Freeze & Re-Audit Historical Source Branches

### Requirement
Before merging code, fetch and compare all known P0-related historical branches against the authoritative branch.

### Output
Record for each:
- head SHA;
- ahead/behind;
- unique files;
- overlapping files;
- classification CLEAN_AHEAD / DIVERGED / ALREADY_CONTAINED;
- merge order;
- high-risk semantic conflicts.

### Important
Search for other branches whose unique commits implement any tracked P0 requirement. Do not merge unrelated experimental branches.

### Commit
`docs(p0): record consolidation source branch audit`.

---

## INT-03 — Consolidate Unified Customer Statement/PDF

Historical source:
`feature/customer-statement-unified-pdf`

### Merge
Use a normal merge preserving commit history. At planning time this branch is clean-ahead and should be the lowest-risk first merge.

### Preserve
- current release-phase-2 functionality;
- server-authoritative statement export;
- itemized sale details;
- transport;
- tests;
- integration branch tracker docs.

### Verification
At minimum:
- backend statement PDF unit/integration tests;
- relevant customer statement E2E;
- frontend customer API tests/type/build where feasible;
- inspect diff for unrelated changes.

### DoD
Unique statement implementation exists on integration branch with no regression.

---

## INT-04 — Post-Merge Customer Statement Baseline Check

### Requirement
Review the actual integrated code, not historical branch assumptions.

Confirm:
- one server PDF renderer;
- Web download points to server PDF;
- Mobile existing endpoint compatibility is not broken;
- customer ledger truth is not duplicated by PDF;
- large export is not silently page-truncated;
- no tenant/plant authorization regression.

Record any remaining gaps under CS00–CS07; do not fix unrelated future CS tasks here unless needed to make the merge safe.

---

## INT-05 — Consolidate P2A-05 Notifications

Historical source:
`feature/p2a-05-notifications-alerts`

### Risk
The branch is heavily diverged from current release and touches schema, app registration, sales, payments, production, cashier, labour, staff, subscription, Web and Mobile.

### Procedure
1. ensure clean authoritative branch;
2. create a safety merge commit using normal merge history;
3. resolve conflicts semantically, not by blanket ours/theirs;
4. current release-phase-2 behavior wins where the old branch would regress newer fixes;
5. notification-specific additions are retained where still compatible;
6. the authoritative `docs/p0-production-completion/**` versions from integration branch always win;
7. inspect every conflicted domain service;
8. never resurrect removed/obsolete code only because old branch contains it.

### Schema review
Ensure notification migrations apply after every current release migration and Prisma schema includes both current release fields and notification models.

### Verification
Focused:
- Prisma validate/generate;
- notification unit tests;
- backend type/build;
- touched sales/payment/production/cashier/labour/subscription tests;
- Web notification compilation/tests;
- Mobile notification tests/type.

### DoD
Existing notification functionality is safely represented on the current Phase-2 codebase. Remaining PRD gaps stay tracked in N00–N07.

---

## INT-06 — Notification Semantic Integration Audit

After merge, specifically verify:
- no business transaction now fails because notification creation/provider call fails;
- tenant/plant targeting is current;
- notification hooks use current service signatures;
- Expo push/device flow remains optional;
- Web/Mobile routes still compile;
- no duplicate event hook introduced by newer release code;
- migrations/indexes are safe.

Record gaps for N tasks rather than hiding them in consolidation.

---

## INT-07 — Consolidate P2C-02 WhatsApp/Customer Communication

Historical source:
`feature/p2c-02-whatsapp-sharing`

### Ordering
Run only after INT-03/04 so unified statement/PDF is already authoritative.

### Conflict policy
- current integrated Customer Statement/PDF wins over older statement-generation assumptions;
- current sale/payment/customer DTOs and validations win where newer;
- retain native share composition, receipt PDF, Web/Mobile share components and tests when compatible;
- do not duplicate financial calculations;
- authoritative P0 docs remain from integration branch.

### Verification
- customer communication unit tests;
- receipt tests;
- Web share tests/type/build;
- Mobile communication tests/type;
- customer statement and sales/payment regressions.

---

## INT-08 — WhatsApp/Communication Semantic Integration Audit

Confirm after merge:
- invoice sharing uses authoritative invoice truth;
- statement sharing can consume unified statement PDF;
- payment receipt derives from current payment truth;
- missing WhatsApp provider does not break native share;
- no false delivered/read claims;
- no cross-tenant/plant sharing path.

Remaining work goes to W00–W07.

---

## INT-09 — Verify Already-Contained P2C-11

Do not merge the historical P2C-11 branch.

Confirm current integration branch contains the P2C-11 functionality already present in release:
- plan authority/entitlements;
- usage metering;
- tenant/platform usage views;
- current intended quota-enforcement policy.

Run a focused regression and record release/source evidence.

---

## INT-10 — Verify Already-Contained P2C-12

Do not merge the historical P2C-12 branch.

Confirm current integration branch contains:
- multi-plant responsibility;
- owner monitoring;
- expected plant-scope behavior;
- current financial completeness/profitability behavior documented for the module.

Run focused regression and record evidence.

---

## INT-11 — Search for Additional Already-Developed P0 Work

Search branches/PRs/commits for P0 task names and parent module IDs.

### Rule
If unique useful P0 code is found:
- add a new INT subtask to tracker before merging it;
- classify and verify it exactly like other historical sources;
- do not merge branches merely because names look related.

If no additional unique P0 code exists, record `NONE FOUND`.

---

## INT-12 — Combined Consolidated Baseline Verification

Run a focused but cross-domain baseline before new development.

Required:
- Prisma validate/generate;
- backend type/build;
- notification tests;
- customer statement/PDF tests;
- sharing tests;
- sales/customer-payment/production/subscription regressions touched by consolidated code;
- frontend type/build + focused tests;
- mobile type/tests for notifications/customer sharing;
- review migration ordering;
- review tenant/plant authorization.

No need to run unrelated GitHub Actions.

All P0 defects found here must be recorded as either:
- consolidation defect to fix before INT-13, or
- a clearly mapped existing P0 task if baseline remains safe.

---

## INT-13 — Declare P0_CONSOLIDATED_BASELINE_READY

May be DONE only when:
- all useful existing P0 branches are consolidated or recorded already-contained;
- no unresolved merge conflict exists;
- authoritative docs are intact;
- integration branch builds/validates at the agreed baseline level;
- no known consolidation defect threatens current release behavior;
- tracker contains commit/test evidence.

After INT-13:
- old feature branches are frozen historical references;
- all remaining P0 development continues only on `integration/p0-production-ready`.
