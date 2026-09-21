# REL01 — Database / Security / Integrity Certification

Status: **VERIFYING — static migration/security/integrity review PASS; populated-database migration rehearsal remains unexecuted because the connected Neon workspace does not expose the BrickOps project**  
Branch: `integration/p0-production-ready`  
Base: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`  
Static review HEAD: `0fad1b3b8d75eab81e5ad01e98a0b2fd5204fc33`  
Date: 2026-09-19

## Gate status

REL01 requires:

- forward migrations on a populated DB;
- tenant isolation;
- Plant isolation;
- RBAC/session security;
- stock/material/finished-goods ledger integrity;
- customer/vendor/payment integrity;
- Production reversal integrity;
- billing/subscription regression where touched.

Current result:

| Area | Status |
| --- | --- |
| Migration DDL safety/static ordering | PASS |
| Tenant isolation/static regression evidence | PASS |
| Plant isolation | PASS after REL01 remediation |
| RBAC/session security | PASS from A01/A05/A07 + focused REL01 review |
| Material/finished stock integrity | PASS at static/registered-test level |
| Customer/vendor/payment integrity | PASS at static/registered-test level |
| Production reversal integrity | PASS from D04-D08 evidence |
| Billing/subscription touched-code review | PASS |
| Populated-database migration execution | **OPEN — not executed** |

REL01 must remain open until the final populated-database migration rehearsal is actually performed.

## Branch relation

At the static review point:

- integration HEAD: `0fad1b3b8d75eab81e5ad01e98a0b2fd5204fc33`;
- integration is **735 commits ahead** of `release/phase-2`;
- integration is **0 commits behind**.

No release baseline commit is missing.

## Migration inventory

Fourteen forward migration directories are added after `release/phase-2`:

1. `20260918160000_p2a05_notifications`
2. `20260918221500_p2a05_notification_outbox`
3. `20260918224500_p2a05_notification_delivery`
4. `20260918232000_p2a05_notification_condition_state`
5. `20260918235000_p2a05_operational_alert_evaluator_index`
6. `20260918235900_p2b05a_tenant_profile`
7. `20260919000500_p2b05a_tenant_logo`
8. `20260919003000_p2b05a_plant_metadata_default`
9. `20260919004500_p2b05a_active_plant_reselection`
10. `20260919091000_p2b05d_production_machine_shift_masters`
11. `20260919093000_p2b05d_structured_production_refs`
12. `20260919101500_p2b05d_direct_production_cost`
13. `20260919110000_p2b05d_production_reversal`
14. `20260919114500_p2b05d_correct_entry_lineage`

## Migration destructive-operation scan

Static SQL review found:

- no `DROP TABLE`;
- no `DROP COLUMN`;
- no `TRUNCATE`;
- no data `DELETE FROM`;
- no unsafe conversion of populated nullable columns to `NOT NULL`;
- no destructive historical stock/financial rewrite;
- new Production status uses a safe default for existing rows;
- new columns/tables/FKs/indexes are additive.

### Default Plant backfill

`20260919003000_p2b05a_plant_metadata_default` intentionally repairs legacy default-Plant state before creating the uniqueness constraint.

It:

- clears invalid defaults on inactive/deleted Plants;
- deterministically retains one active default when duplicates exist;
- deterministically selects the oldest active Plant when a tenant has no default;
- only then creates the one-active-default-per-tenant partial unique index.

No tenant data is removed.

### Production reversal valuation trigger

`20260919110000_p2b05d_production_reversal`:

- adds Production reversal state/metadata;
- does not rewrite existing MaterialStock or ProductionLedger history;
- listens only for `PRODUCTION_REVERSAL_IN`;
- reads the exact immutable historical `PRODUCTION_OUT` valuation source;
- locks the current valuation row before updating it;
- restores the historical value through a compensating valuation entry;
- protects idempotency through the source-material-ledger identity;
- raises an explicit error when required historical valuation evidence is absent;
- drops/recreates only its own trigger definition.

Static result: PASS.

## Populated database rehearsal

The connected Neon workspace was inspected specifically to avoid touching a live database blindly.

Available connected projects did **not** include a BrickOps project.

Therefore:

- no BrickOps production/default database was touched;
- no temporary BrickOps branch could be created;
- no migration SQL was executed against a populated BrickOps clone;
- REL01 does **not** claim this requirement passed.

Required closure action remains:

```text
clone/branch the current populated BrickOps database
→ apply the 14 forward migrations in repository order
→ verify migration completion
→ verify representative tenant/Plant/stock/financial row counts and constraints
→ discard the temporary branch
```

This should be done against an isolated clone/Neon branch, never directly as the first execution on live data.

## REL01 Plant-scope security finding

REL01 found an important cross-cutting defect:

Several financial/stock flows still used legacy authorization of the form:

```ts
if (userPlants.length > 0 && !hasRequestedPlant) deny();
```

For a non-Owner with **zero memberships**, that condition skipped authorization entirely and could restore tenant-wide operational access.

This contradicted the already-certified A05 rule:

- Owner has explicit all-Plant authority;
- non-Owner access comes only from active Plant memberships;
- zero active memberships means zero operational Plant authority.

### Remediated paths

#### Material Adjustment
Commit:
`9331c05a`

Now uses:
- `resolveOperationalPlantScope`;
- `assertOperationalPlantAccess`.

#### Damage Entry
Commit:
`4c805c72`

Plant authorization now fails closed before stock mutation.

#### Cashier
Commits:
- `c13cd1eb`
- `06fc1bd7`

Now canonical for:
- create;
- update;
- list;
- summary;
- ledger;
- add funds;
- handover;
- cashier candidate-user list.

Important zero-membership behavior:
- unfiltered cashier list returns no inaccessible tenant cashiers;
- candidate-user list returns no global tenant users.

#### Vendor Payment
Commit:
`2e8bf83f`

Create/reverse now use canonical scope.

The minimum compatibility-preserving tenant-wide rule is:
- Owner retains global authority;
- a non-Owner with zero active Plant responsibility cannot create/reverse tenant-wide vendor financial operations;
- valid Managers with existing Plant responsibility retain the existing tenant-wide unallocated-payment behavior unless an explicit Plant source exists;
- when Plant provenance exists, that Plant must be authorized.

#### Customer Payment
Commit:
`57657e55`

Authorization is now enforced **inside the payment transaction** before financial mutation.

Create:
- cashier-backed payment validates cashier Plant canonically;
- non-Owner with zero Plant responsibility cannot create an unscoped tenant-wide payment.

Reverse:
- cashier Plant is validated;
- allocated Sale Plants are all validated;
- zero-responsibility non-Owner cannot reverse an unscoped payment.

#### GST Sales
Commit:
`f3563025`

REL01 broader scan found explicit GST/NON-GST V2 Sales still had the legacy membership-length rule even though standard Sales was canonical.

GST Sales now uses the same A05 canonical scope for:
- tax preview;
- GST/NON-GST sale creation.

## Focused REL01 security regression

New:
`backend/tests/integration/final-financial-plant-scope.rel01.integration.test.ts`

Registered in:
`backend/tests/integration/index.test.ts`

Commits:
- `d66b68f5`
- `878a0060`
- `0fad1b3b`

The suite creates:

- Plant A;
- Plant B;
- a Manager with zero Plant memberships;
- a Manager assigned only to Plant B.

Both attempt Plant A operations.

Denied coverage:

- unfiltered Cashier visibility;
- Cashier summary;
- Cashier external funding;
- Damage Entry;
- Material Adjustment;
- Customer Payment through Plant A cashier;
- Vendor Payment for Plant A;
- explicit GST/NON-GST V2 Sale for Plant A.

Zero-membership-specific coverage:

- unscoped customer ADVANCE payment;
- unscoped vendor ADVANCE payment.

The suite snapshots before/after:

- FinishedGoodsStock available/damaged quantity;
- MaterialStock quantity;
- DamagedBrick count;
- MaterialAdjustment count;
- CashierLedger count;
- CustomerPayment count;
- VendorPayment count;
- Sale count;
- Customer outstanding/advance;
- Vendor outstanding/advance.

All denied requests are asserted to be non-mutating.

Owner all-Plant authority is retained.

## Broader changed-service Plant review

Changed operational services were scanned after remediation.

Canonical/no legacy membership-length bypass:

- Expense;
- Labour;
- Material Purchase;
- Material Adjustment;
- Damage Entry;
- Cashier;
- Customer Payment;
- Vendor Payment;
- Production;
- Production Master;
- Production Report;
- Production Dashboard;
- standard Sales;
- GST Sales;
- Invoice;
- Invoice Profile;
- Statement;
- Payment Receipt.

No remaining `userPlants.length > 0` / zero-membership-global authorization pattern was found in those changed operational service paths.

## Tenant / session / RBAC integrity

Inherited certification:

- A01 — session ownership, list/revoke one/revoke others, logout, reset/status revocation;
- A05 — active Plant canonical session context and access-removal safety;
- A07 — Auth/Tenant/Plant/existing onboarding final certification;
- CS-R01 — tenant/BOLA/Plant statement security;
- W-R01 — source-document Plant authorization.

No REL01 code change weakens these controls.

## Customer financial integrity

Existing focused suites cover:

- customer sales/payment ledger consistency;
- CustomerAccountSummary reconciliation;
- payment reversal;
- advance creation/application;
- concurrency/idempotency;
- rollback/no partial writes;
- receivables;
- statement reconciliation;
- cashier-linked customer collections.

REL01 additionally locks Plant authorization before payment mutation.

Static result: PASS.

## Vendor financial integrity

Existing suites cover:

- vendor purchases/payments;
- vendor account summary;
- advances;
- reversal;
- cashier interaction;
- concurrency/idempotency;
- financial consistency.

REL01 adds canonical Plant access to payment create/reverse.

Static result: PASS.

## Cashier integrity

Existing cashier-funding coverage already verifies:

- owner contribution;
- loan/borrowed money;
- account transfer/other receipt classification;
- funding does not inflate customer collections;
- expense debit interaction;
- customer collection separation;
- duplicate/idempotency behavior;
- cross-tenant protection;
- wrong-Plant protection;
- inactive Cashier behavior;
- handover compatibility.

REL01 closes the zero-membership bypass.

Static result: PASS.

## Material / finished stock integrity

Existing Production/Damage/Material/Sales suites cover:

- raw material stock;
- MaterialStockLedger;
- finished stock;
- sale deduction/cancellation restoration;
- damage deduction;
- adjustment negative-stock protection;
- production consumption;
- production reversal compensation;
- reversal conflict with downstream stock use.

REL01 adds fail-closed scope checks before Damage and Material Adjustment mutations.

Static result: PASS.

## Production reversal integrity

Inherited from D04-D08:

- exact raw material restore;
- finished-goods compensation;
- immutable REVERSED state;
- downstream conflict rejection;
- race/idempotency protection;
- valuation restoration;
- Correct Entry lineage;
- no hard-delete correction path.

Static result: PASS.

## Billing / subscription regression where touched

REL01 compared the changed billing/subscription services against `release/phase-2`.

The financial subscription transition logic is preserved.

Changes are limited to:

- retaining the updated subscription record as `after`;
- generating deterministic notification idempotency keys;
- enqueueing subscription transition notification/outbox work in the existing transaction.

Reviewed:
- billing cancellation;
- plan-change reconciliation;
- provider reconciliation;
- billing webhook;
- subscription-admin transitions.

No pricing, entitlement, invoice, provider-state, subscription status, cancellation, or reconciliation formula was replaced by communication logic.

Existing billing/subscription reconciliation and P2C-11/P2C-12 regression suites remain applicable.

Static result: PASS.

## No CI / execution claim

Per BrickOps instructions:

- no CI was run;
- no GitHub Actions/workflow files were added or changed;
- focused automated tests are committed/registered but are **not claimed as executed** in this GitHub-only code session;
- the populated DB migration rehearsal is explicitly still OPEN.

## Final connected-workspace recheck — 2026-09-19

After REL02 closure, the connected Neon workspace was checked again before final RC review.

Result:
- connected Neon project count: **0**;
- no BrickOps database project/branch is available through the authorized connector;
- therefore no populated BrickOps clone can be created or migrated from this session;
- no live/unknown database was touched.

Current integration branch migration inventory remains exactly **14 forward migrations** after `release/phase-2`.

This keeps the populated-database rehearsal as the only open REL01 item.

## Result

**REL01 static security/integrity review: PASS.**

**REL01 final status: VERIFYING / NOT CLOSED** only because the required populated BrickOps database migration rehearsal has not actually been executed.

REL02 may proceed independently.

REL03 remains blocked until:
1. populated DB migration rehearsal passes; and
2. REL02 is closed.
