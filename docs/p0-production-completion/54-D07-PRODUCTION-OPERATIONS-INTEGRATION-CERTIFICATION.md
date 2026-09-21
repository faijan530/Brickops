# D07 — Production History / Reports / Dashboard / Alerts Certification

Status: **DONE — backend/Web/Mobile integration + manual/static review PASS with focused integration coverage committed**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Scope

D07 makes the new production metadata operationally useful without creating a second dashboard domain.

Delivered:
- complete server-side Production history filtering;
- inactive historical master filter options;
- material variance report;
- known direct-cost report;
- productivity report;
- existing Production Dashboard aggregation extensions;
- Web history filtering;
- Mobile history filtering;
- actionable reversal/correction notifications only;
- dedupe/no-routine-alert behavior.

## History filters

`GET /api/v1/productions` supports:
- dateFrom/dateTo;
- Plant;
- Brick/Product;
- Recipe;
- Machine;
- structured Shift;
- legacy Shift;
- Supervisor;
- POSTED/REVERSED status;
- hasMaterialOverride;
- pagination.

Filters are pushed into Prisma before pagination.

Date-range policy:
- invalid order rejected;
- max bounded range;
- Plant scope enforced by canonical A05 operational scope.

Commits:
- `d65ccbc1`
- `0b94e66b`
- `13f100b3`
- `fe4dbcda`
- `5c54607c`

## Historical filter options

New endpoint:
`GET /api/v1/production-reports/history-filter-options?plantId=<uuid>`

Options are derived from actual Production history, not only active masters.

Returned:
- Brick/Product;
- Recipe;
- Machine;
- structured Shift;
- Supervisor;
- legacy Shift.

This means a historical Production remains filterable after its Recipe/Machine/Shift/Supervisor is inactive.

The endpoint is tenant/Plant scoped and exposes only display-safe identity/status fields.

Commits:
- `2f87d923`
- `667156a9`
- `54ff2dd3`
- `76d06732`
- `e737f3e3`

## Reports

### Variance
Existing D02 report remains:
`GET /api/v1/production-reports/variance`

D07 report queries now exclude REVERSED Production from active operational aggregates.

### Direct cost
Added:
`GET /api/v1/production-reports/direct-cost`

Returns:
- v2 costed Production count;
- output quantity;
- immutable material cost;
- explicitly linked labour cost;
- explicitly linked direct expense only if/when available;
- known direct cost;
- known direct cost per brick;
- legacy material-only coverage separately.

No unlinked expense is inferred.

### Productivity
Added:
`GET /api/v1/production-reports/productivity`

Groups by:
- Machine;
- structured Shift;
- Supervisor.

Returns:
- production count;
- quantity produced;
- planned quantity;
- achievement % when planned quantity is non-zero.

Historical inactive names remain readable.

Commits:
- `c713e520`
- `55e6ac3c`
- `5a5a7760`
- `e98116d7`

## Existing Production Dashboard integration

No second dashboard was created.

The current Production Dashboard now:
- uses canonical Plant scope;
- excludes REVERSED output from active production totals;
- exposes reversal count;
- exposes Production-with-override count;
- exposes v2 costed Production count;
- exposes total immutable material cost;
- exposes explicitly linked labour cost;
- exposes known direct cost.

Web renders these signals in the existing Production Dashboard as **Production intelligence**.

Commits:
- `1d9acada`
- `2429d613`
- `515c0478`

## Web history

Web Production History now sends every filter to the server before pagination.

Filter UI:
- Plant;
- date from/to;
- Brick/Product;
- override state;
- Recipe;
- Machine;
- structured Shift;
- legacy Shift;
- Supervisor;
- status.

Inactive historical options are labelled as inactive rather than removed.

Page totals are explicitly labelled **Visible Production** / **Visible Material Cost** because they represent the currently returned page, not a fabricated all-history total.

Commits:
- `158649c6`
- `ed825b5b`
- `b09f0009`
- `b7581250`
- `c3985f04`

## Mobile history

Mobile Production History now has a compact filter sheet using the same server filters:
- date range;
- status;
- override;
- Brick/Product;
- Recipe;
- Machine;
- structured Shift;
- legacy Shift;
- Supervisor.

Historical inactive options are retained and visibly labelled.

Commit:
- `5db51b9b`
- `4e686652`

## Notification policy

D07 follows the PRD rule:
**do not alert on every normal production or every material override.**

Removed routine Production-created/override notification emission from the Production create path.

New actionable alerts:
- PRODUCTION_REVERSED — HIGH;
- PRODUCTION_CORRECTED — NORMAL.

Both:
- target Owner/Manager;
- deep-link to Production History;
- use stable dedupe keys;
- are only emitted after non-reused successful operations.

Commits:
- `d01cc0f1`
- `c3f9f3fd`

No arbitrary material-variance threshold alert was added because no approved/configured threshold exists.
No repeated-damage heuristic was invented without trustworthy approved rule/data.

## Focused integration coverage

File:
`backend/tests/integration/production-d07-operations.p2b05d.integration.test.ts`

Registered in the integration index.

Coverage:
- filters execute server-side before pagination;
- Machine/Shift/Supervisor/Recipe inactive history;
- POSTED vs REVERSED;
- override true/false;
- invalid date order;
- variance scope;
- direct-cost scope;
- productivity filters/achievement;
- dashboard excludes reversed output;
- dashboard operational signals;
- Manager unfiltered scope only includes assigned Plant;
- Manager cannot query another Plant;
- historical option BOLA;
- routine Production/override emits no Production alert;
- reversal notification exists once;
- same-key reversal replay does not duplicate notification;
- corrected Production emits one corrected notification;
- corrected Production does not emit routine Production notification.

Commits:
- `ad9329a5`
- `bb2523c3`
- `f69dddcf`

Related D04 test cleanup:
- `1c99c9be` uses raw SQL reads for SQL-managed valuation tables rather than non-schema Prisma models.

## Performance / integrity

- history filtering occurs in DB;
- report range is bounded;
- variance is DB-grouped;
- productivity is DB-grouped;
- direct cost reads immutable snapshots;
- historical option queries use DB grouping + bounded metadata fetches;
- no report creates stock/financial movement;
- no N-per-production report query;
- tenant/Plant scope is canonical.

## Execution evidence

Current BrickOps execution mode:
- no CI;
- no GitHub Actions/workflow changes;
- focused automated tests are committed/registered but not claimed as executed in this GitHub-only session.

Manual/static backend + Web + Mobile + notification + query-scope review: **PASS**.

## Result

**D07 DONE.**

Next task:
**D08 — P2B-05D Final Production Certification**.
