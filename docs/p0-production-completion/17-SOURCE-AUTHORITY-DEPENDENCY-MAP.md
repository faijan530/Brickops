# BrickOps P0 — Source Authority & Dependency Map

Status: **REFERENCE AUTHORITY**
Working branch: `integration/p0-production-ready`

The local small-task PRD/DLDs are the execution decomposition. The Confluence pages below remain product/business source authority. Current production code remains the implementation baseline that must not be regressed.

## Authority precedence

When there is tension:
1. explicit latest approved product decision in the P0 tracker/task catalog;
2. authoritative parent PRD/DLD;
3. current `release/phase-2` production-compatible behavior for unspecified compatibility details;
4. old feature-branch behavior only as historical implementation evidence.

Never resurrect an old branch behavior merely because it differs from current release.

## Program-level authorities

- Phase 2 development plan: https://jasiqlabs.atlassian.net/wiki/spaces/SD/pages/352911805
- Phase 2C master plan: https://jasiqlabs.atlassian.net/wiki/spaces/SD/pages/369065987
- Android master PRD: https://jasiqlabs.atlassian.net/wiki/spaces/SD/pages/363397121
- Final Product Definition: https://jasiqlabs.atlassian.net/wiki/spaces/SD/pages/308510736

## P0 module authorities

| Local track | Product authority |
|---|---|
| N00–N07 | P2A-05 Notifications & Alerts — page 353468537 |
| A00–A07 | P2B-05A Authentication, Tenant, Plant & Onboarding Completion — page 353337689 |
| D00–D08 | P2B-05D Production Operations Completion — page 353501342; D00 also reconciles the minimum relevant P2B-05B master/config boundary, page 353566721 |
| CS00–CS07 | Customer Statement PDF Unified Web & Mobile — page 385843202 |
| C01-00–C01-08 | P2C-01 Curing & Ready-to-Sell Stock — page 369164289 |
| W00–W07 | P2C-02 WhatsApp Sharing & Customer Communication — page 369131522 |
| R03-00–R03-09 | P2C-03 Referral Rewards, Promotions & Subscription Credits — page 369197058 |
| AD05-00–AD05-08 | P2C-05 Trial Activation & Adoption Tracking — page 369197079 |
| AC04-00–AC04-08 | P2C-04 Acquisition Attribution, Campaign & Partner Codes — page 369229825 |
| H07-00–H07-04 | P2C-07 Contextual Help & Micro Training — page 369262593, but only the minimum prerequisite slice is P0 here |
| SUP10-00–SUP10-12 | P2C-10 Customer Support & Assisted Service — page 369000451 |
| P2C-11 evidence | P2C-11 Plan Entitlements, Usage Metering & Tenant Analytics — page 370016258 |
| P2C-12 evidence | P2C-12 Multi-Plant Responsibility & Owner Monitoring — page 376078338 |
| P2C-12.2 evidence | Multi-Plant Creation & Management — page 376340481 |

## Important dependency ownership

- P2A-02 owns subscription/payment/trial truth.
- P2A-05 owns durable notification delivery/provider retry.
- P2B-05A owns canonical onboarding and plant/session foundation.
- P2B-05D owns production correction/reversal.
- P2C-05 owns activation/adoption state.
- P2C-03 owns referral/promotion/subscription-credit truth.
- P2C-04 only consumes activation/paid/referral outcomes for attribution.
- P2C-01 owns curing readiness, not generic QC/batch traceability.
- P2C-02 owns user-triggered sharing; it does not own invoice/ledger/payment calculations.
- P2C-10 support may read narrow safe diagnostics but does not own tenant business data.
- Customer Statement PDF consumes customer/sale/payment ledger truth; it never becomes an alternate ledger.

## P2C-12 / P2C-12.2 current-code reconciliation

Confluence page 376340481 still says `Implementation in progress`, but current `release/phase-2` already contains the P2C-12.2 implementation:
- backend `POST /plants` with authenticated tenant authority;
- transactional plant-limit locking/assertion;
- Plant + creator UserPlant + PLANT_CREATED audit in one transaction;
- Web Owner Plant Control Add Plant dialog/API/validation;
- Mobile Owner Control Add Plant entry point + AddPlantScreen/API/validation;
- online-only Mobile plant creation;
- backend integration coverage including five-plant creation and plan-limit rejection;
- Web validation tests;
- Mobile management/monitoring tests.

Therefore P2C-12.2 is treated as **already delivered, regression evidence required**, unless INT/final verification discovers a concrete gap. Do not rebuild it merely because the Confluence status label was not updated.

## Dependency gates

```text
INT-13
 ├─ P2A-05 → required for full P2C-10
 ├─ P2B-05A → P2C-05 → P2C-04
 ├─ P2B-05D → P2C-01
 ├─ Customer Statement → P2C-02 statement-sharing completion
 ├─ P2C-03 ───────────────→ P2C-04
 └─ minimum P2C-07 + P2A-05 → P2C-10
```

Optional integrations must not become false blockers when the parent PRD explicitly allows later integration.
