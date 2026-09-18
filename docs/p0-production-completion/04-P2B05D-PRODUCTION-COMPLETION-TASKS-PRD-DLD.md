# P2B-05D Production Operations — Small-Task PRD + DLD Catalog

Execution branch: `integration/p0-production-ready`.

Parent PRD: P2B-05D Production Operations Completion.

Current production create, recipe/version snapshots, auto-consumption, overrides, stock effects, idempotency and existing ledgers are authoritative and must not be rebuilt.

---

## D00 — Machine/Shift Master Prerequisite Slice

### Trigger
Execute only if the post-INT-13 consolidated schema still lacks Machine and Shift masters required by production completion.

### PRD
Implement the smallest reusable Machine/Shift master capability directly on `integration/p0-production-ready`. Do not create a separate P2B-05B branch and do not implement unrelated configuration scope.

### DLD
Machine:
- id, tenantId, plantId;
- name/code optional;
- status ACTIVE/INACTIVE;
- project-standard timestamps/soft-delete semantics.

Shift:
- id, tenantId, plantId;
- name;
- optional start/end time;
- status;
- timestamps.

APIs:
- list/create/update/inactivate;
- strict tenant/plant scope;
- role/permission checks consistent with masters.

Rules:
- history keeps references to inactive masters;
- no hard delete when referenced;
- names unique per plant where appropriate;
- existing tenants remain valid.

### Tests
Tenant/plant BOLA, permissions, duplicate names, inactive behavior, migration on populated DB.

### DoD
The prerequisite is available on the same integration branch and D01 may proceed.

---

## D01 — Production Reference Fields & Snapshots

### PRD
Add optional structured production references:
- machineId;
- shiftId while preserving legacy free-text shift;
- supervisorUserId;
- plannedQuantity.

Store name snapshots for historical readability where required by PRD.

### DLD
Forward migration with nullable fields.

Validation:
- machine/shift same tenant + plant and active for new production;
- supervisor same tenant and authorized for plant;
- existing legacy shift still accepted;
- new UI prefers structured shift;
- inactive referenced master remains readable on history.

Do not change stock calculations in this task.

### Tests
legacy production unchanged, cross-tenant/cross-plant refs rejected, inactive new refs rejected, historical inactive refs display.

### DoD
Reference metadata is additive and safe.

---

## D02 — Material Variance + Process Wastage Analytics

### PRD
Expose standard vs actual material consumption without creating duplicate stock movements.

Formula:
- varianceQty = actual - calculated/standard;
- variancePct = varianceQty / standard * 100;
- standard 0/missing => N/A.

Add optional process wastage quantity/note strictly for analytics unless a separately approved stock meaning exists.

### DLD
- actual consumed remains stock truth;
- recipe standard remains comparison only;
- no second ledger movement for variance;
- do not mix finished damage with raw-material variance;
- no divide-by-zero;
- add report/query service aggregated DB-side;
- endpoint e.g. `GET /api/v1/production-reports/variance`;
- filters: period/plant/product/machine/shift/supervisor as available.

### Tests
positive/negative/zero variance, N/A standard, overrides, large datasets query shape.

### DoD
Variance is reproducible and has zero additional inventory effect.

---

## D03 — Historical Direct Production Cost Snapshot Extension

### PRD
Extend existing production cost snapshot to represent historical direct cost accurately.

Snapshot components:
- materialCost;
- explicitly linked labourCost;
- explicitly linked directExpenseCost if such linkage exists;
- totalDirectCost;
- costPerBrick;
- calculationVersion.

### DLD
Rules:
- preserve existing material-cost foundation;
- do not sum all labour for a day/plant;
- include labour only with explicit production linkage or approved deterministic allocation;
- include expenses only with explicit production linkage;
- old snapshots never change when current rates change;
- legacy production without complete snapshot shows unavailable/partial according to explicit policy, never fabricated values.

Add `GET /api/v1/productions/:id/cost` and/or report service.

### Tests
rate changes after posting, linked/unlinked labour, zero output protection, legacy snapshot.

### DoD
Direct cost is historical and auditable.

---

## D04 — Production Reversal Transaction Engine

### PRD
Add explicit:
`POST /api/v1/productions/:id/reverse`
with required reason.

Never hard-delete posted production.

### DLD
Single transaction:
1. load active production with lock/transaction-safe strategy;
2. tenant/plant/role validation;
3. check current reversibility;
4. reverse finished-goods production increment;
5. restore exact raw-material consumption;
6. create compensating production/material ledger entries;
7. reverse/mark cost snapshot according to schema design;
8. mark production REVERSED or equivalent immutable status;
9. audit actor/reason/reference;
10. commit.

Rules:
- no negative finished stock;
- raw material restored exactly once;
- original posted quantities are not edited in place;
- reversal is distinguishable from deletion.

### Tests
untouched production reversal, already reversed, unauthorized, cross-tenant, exact ledger/stock restoration.

### DoD
Simple safe reversal works atomically.

---

## D05 — Reversal Conflict, Concurrency & Exactly-Once Hardening

### PRD
Protect D04 under real downstream activity and retries.

### DLD
Required explicit conflict:
`PRODUCTION_REVERSAL_STOCK_CONFLICT`

Reject reversal when produced goods are no longer sufficiently reversible because of:
- sale;
- dispatch when domain exists;
- damage;
- stock adjustment;
- other downstream finished-stock consumption.

Response should provide safe actionable quantities when possible.

Concurrency:
- two reversal requests → one compensating set;
- concurrent sale vs reversal → one valid winner, no negative stock;
- retry with same operation identity remains idempotent;
- transaction failure rolls back all compensating movements.

### Tests
all above races/conflicts using real PostgreSQL/integration transactions.

### DoD
Reversal cannot corrupt stock under concurrency.

---

## D06 — Correct Entry UX

### PRD
Correction is:
`reverse incorrect production → create corrected new production`.

Do not add arbitrary PATCH editing of posted stock-affecting fields.

### DLD
Web/mobile Production detail:
- show Reverse action only when role permits;
- require reason;
- show conflict error clearly;
- after successful reversal offer Correct Entry;
- prefill a NEW production form from original immutable data;
- generate a new idempotency key;
- preserve links to original/correction if schema supports explicit correction reference.

Offline:
- reversal/correction is online-only;
- offline-created production may be corrected only after server sync/posting.

### Tests
UI permissions, reversal success, conflict, corrected new production, no silent mutation.

### DoD
Users can safely correct mistakes without hidden stock edits.

---

## D07 — History Filters, Reports, Dashboard & Alerts Integration

### PRD
Make new operational metadata useful without rebuilding dashboard domains.

### DLD
History filters:
- date;
- plant;
- brick/product;
- recipe;
- machine;
- shift/legacy shift;
- supervisor;
- status;
- hasMaterialOverride.

Reports:
- variance;
- direct cost;
- productivity.

Dashboard additions only through existing dashboard aggregation layer.

Alerts only for actionable exceptions:
- material variance over configured/approved threshold;
- repeated high damage when enough trustworthy data exists;
- optional owner notification for reversal/correction.

Do not alert on every normal production/override.

### Tests
filters, inactive master history, aggregation scope, tenant/plant access, no alert spam/dedupe.

### DoD
Production completion is visible and operationally useful.

---

## D08 — P2B-05D Final Certification

### Required E2E 1
```text
create material stock + recipe
→ create production using machine/shift/supervisor
→ one material override
→ verify raw stock
→ verify finished stock
→ verify production/material ledgers
→ verify cost snapshot
→ link eligible labour
→ verify direct cost/variance
→ reverse before downstream sale
→ verify exact restoration
```

### Required E2E 2
```text
create production
→ consume/sell produced stock
→ attempt reversal
→ receive PRODUCTION_REVERSAL_STOCK_CONFLICT
→ no stock/ledger mutation
```

### Certification
Run:
- production/recipe/auto-consumption;
- material stock/ledger;
- finished stock;
- damage;
- sales;
- labour;
- dashboard/reports;
- notifications;
- audit;
- offline production create;
- concurrency/idempotency;
- backend/frontend/mobile builds/tests for touched areas.

### Exit
No P0 stock/financial/security defect; migrations safe; PR only to release/phase-2.
