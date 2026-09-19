# D03 — Historical Direct Production Cost Certification

Status: **DONE — additive schema/API implementation + manual/static integrity review PASS with focused integration coverage committed**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Goal

Extend the existing immutable Production material-cost snapshot into a safe direct-cost view without inferring unrelated labour or expenses.

## Existing authority preserved

The existing Production posting transaction remains authoritative for:
- exact material quantity movements;
- inventory valuation snapshot;
- totalMaterialCost;
- original material costPerBrick;
- materialBreakdown.

D03 does not recalculate historical material cost from current purchase rates.

## Explicit labour linkage

The current authoritative LabourWorkEntry flow now accepts optional:
`productionId`.

A linked work entry must:
- belong to the authenticated tenant;
- use the same Plant as the Production;
- pass canonical Plant access;
- link to an existing Production cost snapshot.

No same-day / same-Plant inference is used.

Schema/migration:
- `6b75226d`
- `23aabce4`

Request/service:
- `27bcb7cf`
- `e9cb8d03`
- `0e17d787`

## Canonical labour Plant security

The touched Labour module previously used the legacy assumption:
`zero UserPlant memberships => global access`.

That is incompatible with A05.

D03 replaces it with canonical `resolveOperationalPlantScope` / `assertOperationalPlantAccess`:
- Owner explicit all-Plant authority;
- non-Owner requires active Plant membership;
- zero memberships means no operational Plant access.

Commit:
- `dca7cb8b`

## Direct-cost snapshot v2

New Productions initialize snapshot v2 with:
- totalMaterialCost;
- labourCost = 0;
- directExpenseCost = null;
- totalDirectCost = material cost;
- directCostPerBrick;
- materialBreakdown;
- labourBreakdown = [];
- directExpenseBreakdown = null;
- calculationVersion = 2;
- costCoverage = MATERIAL_PLUS_LINKED_LABOUR.

Commit:
- `954f17a4`

Existing snapshots are not backfilled or rewritten.

## Linked labour cost update

Creating an explicitly linked LabourWorkEntry:
1. executes inside the existing Labour transaction;
2. acquires a transaction advisory lock for the Production cost snapshot;
3. validates Production tenant + Plant;
4. creates normal labour accounting entry/ledger;
5. adds the posted finalAmount to labourCost;
6. stores an immutable labour breakdown row with:
   - workEntryId;
   - labourId;
   - labourName snapshot;
   - workDate;
   - amount;
   - status;
7. calculates totalDirectCost;
8. calculates directCostPerBrick;
9. commits atomically.

The posted work-entry finalAmount is the historical labour cost; later Labour master-rate changes cannot change it.

Commit:
- `076374c8`

## Labour reversal

Reversing a linked LabourWorkEntry:
- follows the existing Labour reversal transaction;
- updates the same Production cost snapshot under the advisory lock;
- subtracts the exact posted finalAmount once;
- marks the corresponding labourBreakdown row REVERSED;
- records reversal timestamp/reason;
- recomputes totalDirectCost/directCostPerBrick;
- second Labour reversal remains rejected by the existing exactly-once rule.

No Production material/finished stock movement is caused by Labour reversal.

## Direct expense policy

The current Expense domain has no explicit Production relation.

D03 intentionally does **not** infer:
- all same-day Plant expenses;
- all category expenses;
- all cashier expenses.

Therefore:
- directExpenseCost remains null;
- directExpenseBreakdown remains null;
- cost endpoint reports `EXPLICIT_LINK_ONLY_NOT_AVAILABLE`.

This is partial direct cost, not fabricated full cost.

A future explicitly approved Production↔Expense link can extend the snapshot without changing D03’s material/labour history.

## Cost endpoint

Added:
`GET /api/v1/productions/:id/cost`

Roles:
- Owner;
- Manager;
- Supervisor.

Plant/tenant security is inherited from the canonical Production `findById` authority.

New snapshot response:
- status = PARTIAL;
- calculationVersion = 2;
- coverage = MATERIAL_PLUS_LINKED_LABOUR;
- material cost;
- linked labour cost;
- direct expense = null when no explicit link exists;
- total known direct cost;
- direct cost per brick;
- immutable breakdowns.

Legacy snapshot response:
- status = LEGACY_PARTIAL;
- calculationVersion = 1;
- coverage = LEGACY_MATERIAL_ONLY;
- totalDirectCost safely falls back to immutable material cost;
- labour/expense remain null;
- no historical cost is fabricated.

Commits:
- `b27e8614`
- `4dd4fbe5`
- `dabd7f90`

## Zero-output policy

Although normal Production creation requires positive output, legacy/imported rows may theoretically contain zero output.

D03 policy:
- never divide by zero;
- direct cost may remain known;
- costPerBrick is 0/unavailable according to stored historical snapshot;
- no invented denominator.

## Focused integration coverage

File:
`backend/tests/integration/production-direct-cost.p2b05d.integration.test.ts`

Registered in:
`backend/tests/integration/index.test.ts`

Coverage:
- v2 material-only initial snapshot;
- unlinked labour excluded;
- linked labour included;
- linked labour breakdown;
- later Labour default-rate change does not change history;
- same-day unlinked Expense excluded;
- Labour reversal removes exact linked amount;
- second reversal rejected;
- cross-Plant Production linkage rejected atomically;
- no LabourWorkEntry/LabourLedger residue after rejected linkage;
- legacy material-only snapshot policy;
- zero-output protection;
- cross-tenant Production cost read rejected.

Commits:
- `635511b7`
- `41da9208`

## Performance/concurrency

- no daily Plant-wide labour scan;
- no daily Expense scan;
- direct-cost update is O(1) around one explicit Production;
- concurrent linked labour writes serialize via Production-specific advisory lock;
- cost endpoint reads the stored historical snapshot.

## Execution evidence

Per current BrickOps rules:
- no CI;
- no GitHub workflow changes;
- focused automated tests are committed/registered but not claimed as executed in this GitHub-only work session.

Manual/static schema + transaction + cost-history + Plant-security review: **PASS**.

## Result

**D03 DONE.**

Next active task:
**D04 — Production Reversal Engine**.
