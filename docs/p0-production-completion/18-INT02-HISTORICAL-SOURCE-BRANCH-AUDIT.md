# INT-02 — Historical P0 Source Branch Audit

Status: **DONE**
Audit target: `integration/p0-production-ready`
Release baseline: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`

Purpose: freeze the known historical P0 implementation branches as import sources, classify their current relationship to the Phase-2 baseline, identify overlap risk, and define the safe consolidation order.

## Audit result

| Historical branch | Head SHA | vs release/phase-2 | Classification | Consolidation decision |
|---|---|---:|---|---|
| `feature/customer-statement-unified-pdf` | `c544903021895a31af463152677c5e508b7d2d31` | 23 ahead / 0 behind | CLEAN_AHEAD | Merge first in INT-03 |
| `feature/p2a-05-notifications-alerts` | `157efaf28e856c4cb797a70154b7e30b2a985c95` | 80 ahead / 205 behind | DIVERGED | Controlled semantic merge in INT-05 |
| `feature/p2c-02-whatsapp-sharing` | `bb052f08d96c2461bde502ad725d635f33350bd5` | 37 ahead / 203 behind | DIVERGED | Controlled semantic merge after Statement + Notifications in INT-07 |
| `feature/p2c-11-plan-usage-analytics` | `350d30ff9c5f8814f926ee1a848cc9f5e1e2b2ee` | 0 ahead / 294 behind | ALREADY_CONTAINED | Do not merge; verify in INT-09 |
| `feature/p2c-12-multi-plant-responsibility-monitoring` | `764975b2878affa3f72cd5776718afe76b2ae836` | 0 ahead / 99 behind | ALREADY_CONTAINED | Do not merge; verify in INT-10 |

The integration branch contains documentation commits created after the release baseline, so a clean source branch can appear `diverged` relative to the integration branch even when it is clean-ahead of `release/phase-2`. Classification therefore uses both comparisons and actual changed-file ownership.

## 1. Customer Statement/PDF — CLEAN_AHEAD

Unique implementation delta: 11 files.

```text
backend/src/modules/customer-statement/controller/customer-statement.controller.ts
backend/src/modules/customer-statement/service/customer-statement-pdf.ts
backend/src/modules/customer-statement/service/customer-statement.service.ts
backend/tests/e2e/customer.statement.flow.test.ts
backend/tests/integration/customer-statement-export.integration.test.ts
backend/tests/integration/index.test.ts
backend/tests/unit/customer-statement-pdf.test.ts
backend/tests/unit/index.test.ts
frontend/src/app/dashboard/customers/[id]/statement/page.tsx
frontend/src/modules/customer/api.test.ts
frontend/src/modules/customer/api.ts
```

Merge base is exactly the release baseline used to create the P0 integration branch:
`fe468f426923d04e36dcaf486efc9f0fb286fdad`.

Decision:
- safe first merge;
- preserve integration branch tracker/docs;
- run INT-03 test matrix immediately after merge;
- INT-04 audits server-authoritative PDF/data semantics before proceeding.

## 2. Notifications — DIVERGED / HIGH SEMANTIC-RISK

Merge base:
`aaed8093cdc21bf6b7180469d9378deb2c59b351`.

Unique feature delta: 67 files.
Current integration branch has 235 commits after that old merge base.

### Code/config files changed on BOTH histories

The overlap audit found 28 overlapping paths, of which 15 are obsolete copies of the P0 documentation. Those documentation copies must never overwrite the integration branch authority.

The 13 code/config overlaps requiring semantic review are:

```text
backend/prisma/schema.prisma
backend/src/app.ts
backend/src/modules/audit/repository/audit.repository.ts
backend/src/modules/cashier/service/cashier.service.ts
backend/src/modules/expense/service/expense.service.ts
backend/src/modules/material-purchase/service/material-purchase.service.ts
backend/src/modules/production/service/production.service.ts
backend/src/modules/sales/service/sales.service.ts
backend/src/modules/staff/service/staff.service.ts
backend/tests/unit/index.test.ts
mobile/app/(tabs)/more.tsx
mobile/eslint.config.mjs
mobile/package.json
```

Additional notification hooks touch current business domains including customer payments, damage, labour, material adjustment, GST sales, subscription and vendor payments even when Git does not report same-path overlap.

Decision:
- do not use blanket `ours` or `theirs`;
- current Phase-2 business behavior and schema win for compatibility;
- notification-specific models/routes/UI/hooks are retained where semantically valid;
- authoritative `docs/p0-production-completion/**` from integration branch always win;
- INT-05 performs merge; INT-06 performs transaction/provider/dedupe/targeting semantic audit.

## 3. WhatsApp / Customer Communication — DIVERGED / MEDIUM-HIGH SEMANTIC-RISK

Merge base:
`b027426021e10c5674f1a594e9ba985a3f2cea2b`.

Unique feature delta: 28 files.
Current integration branch has 233 commits after the old merge base.

Code/config overlap requiring semantic review:

```text
backend/src/app.ts
backend/tests/unit/index.test.ts
mobile/package.json
mobile/src/modules/sales/SaleDetailScreen.tsx
```

The branch also adds customer-communication services/controllers, payment-receipt PDF/service, Web share components and Mobile share components.

Decision:
- merge only after unified Customer Statement/PDF is already authoritative;
- current integrated Sale/Payment/Customer contracts win where newer;
- Statement sharing must use the unified server PDF rather than an older duplicate assumption;
- native sharing remains usable without provider-sent WhatsApp;
- INT-07 performs merge; INT-08 performs semantic truth/security audit.

## 4. P2C-11 — ALREADY_CONTAINED

Feature branch has zero commits ahead of current release.

Decision:
- do not merge historical branch;
- preserve current release implementation;
- INT-09 runs plan/usage/quota/platform-admin regression and records evidence.

## 5. P2C-12 / P2C-12.2 — ALREADY_CONTAINED

Feature branch has zero commits ahead of current release.

Current release code also contains the P0 P2C-12.2 multi-plant creation work, including transactional plant-limit enforcement, creator UserPlant, PLANT_CREATED audit, Web Add Plant, Mobile Add Plant and dedicated tests.

Decision:
- do not merge historical branch;
- INT-10 verifies both parent P2C-12 and P2C-12.2 acceptance/regression;
- reopen only a concrete failing requirement.

## 6. Frozen-source rule

From this point:
- these historical branches are read-only implementation sources for this P0 program;
- no remaining P0 development should continue on them;
- all new fixes/completion work goes to `integration/p0-production-ready`;
- old tracker/docs inside historical branches have no authority;
- branch deletion is NOT required for the program and is intentionally not performed.

## 7. Safe consolidation order

```text
INT-03 Customer Statement merge
→ INT-04 Statement semantic verification
→ INT-05 Notifications controlled merge
→ INT-06 Notifications semantic audit
→ INT-07 WhatsApp controlled merge
→ INT-08 WhatsApp semantic audit
→ INT-09 P2C-11 already-contained verification
→ INT-10 P2C-12/P2C-12.2 already-contained verification
→ INT-11 search for any additional unique P0 work
→ INT-12 combined consolidated baseline
→ INT-13 P0_CONSOLIDATED_BASELINE_READY
```

## 8. INT-02 Verification

Testing tier: T0.

Evidence checked:
- branch existence;
- current feature head SHAs;
- compare against current `release/phase-2`;
- compare against current integration branch;
- unique changed file sets;
- same-path overlap for stale branches;
- P2C-11/P2C-12 zero-ahead containment.

Result: **PASS**.

No application code, schema or runtime behavior was changed by INT-02.
