# D02 — Material Variance Analytics Certification

Status: **DONE — backend/security/performance implementation + manual/static review PASS with focused integration coverage committed**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Goal

Expose reproducible standard-vs-actual raw-material consumption analytics without creating a second stock truth or any additional stock movement.

Formula:

`varianceQty = comparable actual consumption - calculated/standard consumption`

`variancePct = varianceQty / standard × 100`

When standard is zero:
- variance quantity remains mathematically available;
- variance percentage is `null` / N/A;
- no divide-by-zero occurs.

When there is no calculated/standard quantity:
- the row is treated as manual/non-comparable;
- standard/variance values are null.

## Endpoint

`GET /api/v1/production-reports/variance`

Roles:
- Owner;
- Manager;
- Supervisor.

Supported filters:
- period: TODAY / MTD / YTD / CUSTOM;
- dateFrom/dateTo for CUSTOM;
- plantId;
- brickSizeId;
- machineId;
- shiftId;
- supervisorUserId.

Custom ranges reuse the established BrickOps dashboard date-range policy:
- India business-day semantics;
- invalid ordering rejected;
- maximum 366 days.

Commits:
- `8f211da9` — strict report validation.
- `96c703e2` — controller.
- `c0c248a1` — route.
- `85e3e87e` — app mount.

## Database-side aggregation

The report does not load every ProductionMaterialConsumption row into application memory.

Repository uses bounded database aggregation:
1. group all actual consumption by material + unit;
2. group comparable rows with non-null calculatedQuantity;
3. group override counts;
4. count matching Productions;
5. fetch only referenced material/unit display metadata.

Filters are pushed into the Production relation query before aggregation.

Commits:
- `4b6cc7f`
- `13035cb5`

## Unit correctness

During implementation review, a global quantity summary was rejected because quantities in different units must never be added together.

Final behavior:
- variance is calculated per material + unit;
- summary quantities are grouped by unit;
- no kg + bag + piece global quantity is produced.

Metadata explicitly states:
`Quantities are never summed across different units.`

Commit:
- `41ea4471`

## Stock truth

Authoritative stock behavior remains unchanged:
- `quantityConsumed` stays the actual stock decrement;
- `calculatedQuantity` is comparison-only;
- variance creates no MaterialStockLedger entry;
- variance creates no ProductionLedger entry;
- variance changes no MaterialStock or FinishedGoodsStock;
- reading the report is side-effect free.

No process-wastage stock meaning was invented in D02.

The PRD describes process-wastage quantity/note as optional analytics unless a separately approved stock meaning exists. No separate stock meaning was approved, so D02 intentionally does not add a new inventory-affecting wastage field.

## Plant / tenant security

The report reuses canonical operational plant scope.

When a plant filter is supplied:
- plant must exist in the authenticated tenant;
- caller must have operational access.

Owner retains explicit tenant-wide authority.
Non-Owner unfiltered reports are automatically limited to the caller's accessible plant IDs.

Cross-tenant guessed plant IDs return PLANT_NOT_FOUND and do not reveal foreign report data.

## Focused integration coverage

File:
`backend/tests/integration/production-variance.p2b05d.integration.test.ts`

Registered in:
`backend/tests/integration/index.test.ts`

Coverage:
- positive variance;
- negative variance;
- zero variance;
- zero standard → percentage N/A;
- manual/non-comparable consumption;
- override path;
- material/unit grouping;
- unit-aware summary;
- Machine/Shift/Supervisor filters;
- same production structured refs remain intact;
- cross-tenant Plant BOLA;
- invalid date ordering;
- >366-day range rejected;
- MaterialStockLedger count unchanged before/after report.

Commits:
- `c8c9d0f4`
- `1b4e4a09`

## Performance / bounded-query review

Required D02 tier T6 is addressed structurally by:
- max 366-day custom range;
- DB groupBy rather than row-by-row application aggregation;
- production filters pushed into DB;
- only referenced Material/Unit metadata fetched;
- bounded number of aggregate queries independent of number of Production rows.

No N-per-production query is introduced.

## UI decision

D02 verification matrix requires:
- T2 backend integration;
- T6 performance/query review;
- T7 security/integrity.

Dashboard/report presentation belongs to D07.

No premature duplicate dashboard was added.

## Execution evidence

Per current BrickOps rules:
- no CI;
- no GitHub workflow changes;
- focused automated tests are committed/registered but are not claimed as executed in this GitHub-only work session.

Manual/static DB-query + formula + security + stock-integrity review: **PASS**.

## Result

**D02 DONE.**

Next active task:
**D03 — Historical Direct Production Cost**.
