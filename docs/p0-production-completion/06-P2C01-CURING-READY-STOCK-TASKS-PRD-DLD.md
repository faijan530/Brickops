# P2C-01 Curing & Ready-to-Sell Stock — Small-Task PRD + DLD

> **OUT OF CURRENT P0 SCOPE — 2026-09-19**  
> Historical planning reference only. Do not execute or count these tasks for `integration/p0-production-ready`. Current authority is `01-P0-MASTER-TRACKER.md` + `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`.


Execution branch: `integration/p0-production-ready`
Hard gate: P2B-05D must be merged. P2B-01 transport integration is additive/optional for core if transport is not yet available.

## C01-00 — Prerequisite & Branch Gate
Confirm P2B-05D reversal/correction contract is DONE on the current integration branch. Document stock ledger movement names and finished-stock invariants. Do not create another branch and do not write feature code in this gate task.

## C01-01 — Product Curing Configuration
Add additive fields `curingEnabled` default false and `curingDays` default 0 to the existing product/brick-size authority. Existing tenants remain immediate-ready. Validate non-negative days. Changing config affects future production only. Migration + unit/integration tests; commit immediately.

## C01-02 — CuringLot Schema
Add tenant/plant/production/product, production date, produced qty, loss qty, qty-to-ready, expected-ready date, actual-ready, status, days snapshot, note. unique(productionId); indexes on tenant/plant/status/date. Existing history untouched. Migration-only commit + tests.

## C01-03 — Production Posting Integration
For curing-disabled product preserve current finished-stock increment exactly. For enabled product, production transaction creates CuringLot and does not increment ready stock. Offline production sync uses server configuration and creates exactly one lot. Tests compare enabled/disabled and retry idempotency.

## C01-04 — Mark Ready Engine
Create one transactional readiness service reused by auto/manual. It locks/revalidates CURING lot, increments ready finished stock once, writes ledger/audit, marks READY/actualReadyAt. Scheduled evaluator processes bounded indexed batches by plant/business date. Two workers or worker+user => one increment.

## C01-05 — Extend Date & Curing Loss
Online-only actions. Extend changes expectedReadyDate with reason; does not rewrite production/date snapshot. Loss <= remaining curing qty, reduces only future-ready qty, never deducts already-ready stock, requires reason/audit. No QC classification engine.

## C01-06 — Production Reversal / Sales Safety
Integrate P2B-05D: reversal while CURING cancels lot without ready-stock deduction; reversal after READY uses normal stock-conflict rules. Sale validates ready stock only; curing quantity cannot be sold. Race tests: readiness vs reversal, sale vs readiness.

## C01-07 — Web + Mobile UX
Finished Stock shows Ready / Under Curing / Total Physical, with Ready as sale availability. Curing list/detail: production date, remaining qty, expected date, status, actions. Web/mobile consume same APIs. Read cache allowed; write actions online-only. Loading/empty/error/permission states.

## C01-08 — Final Certification
Positive/negative/concurrency/E2E: configured 7-day product → production → under curing only → cannot sell curing qty → promote once → ready stock → sale. Regression: Production, Recipe, Finished Stock, Damage, Sales, Audit, Offline, Notifications. remain on the integration branch for final combined certification.
