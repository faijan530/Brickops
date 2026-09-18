# INT-04 — Integrated Customer Statement Baseline Manual Audit

Status: **DONE**
Verification mode: manual BrickOps architect + mobile developer + QA review. No CI/GitHub workflow used.

## Reviewed

- backend statement JSON and export services;
- server PDF controller/headers;
- server PDF renderer;
- statement route/RBAC/tenant scoping;
- sale/payment/advance ledger semantics;
- invoice snapshot itemization;
- Web download/print integration;
- Mobile statement download/share path;
- authenticated Mobile file download helper;
- existing Statement unit/integration/E2E/Web tests.

## Baseline findings

### PASS — one authoritative export source

The PDF uses `CustomerStatementService.getStatementExport()`.
Web and Mobile consume the same backend `GET /customer-statements/:customerId/pdf` document source.
No mobile-side or web-side duplicate PDF renderer exists.

### PASS — itemized sales

The export resolves sales in batches and prefers invoice snapshot values. It exposes:
- item name/size;
- quantity;
- rate;
- line amount;
- transport;
- GST;
- invoice total;
- payment method/reference;
- running balance.

### PASS — complete export

The export reads ledger rows in bounded batches rather than screen pagination. The PDF renderer paginates all supplied transactions rather than slicing the first page.

### PASS — read-only business behavior

Statement generation reads Sale/Payment/Ledger/Summary data and writes only audit evidence. It does not mutate sale, stock, payment, cashier, GST or customer financial records.

### PASS — tenant identity

Customer, tenant, sale and payment lookups are tenant-scoped. The PDF route uses authenticated tenant/user context and the existing Customer Statement role contract.

## Defect found and fixed during INT-04

### Period-scoped customer advance leak

The merged export used the live `CustomerAccountSummary.availableAdvance` while the rest of a ranged statement was calculated from ledger rows inside the selected historical period.

That could make an older ranged PDF display an advance created after the statement period.

BrickOps customer-ledger semantics already encode advance as a negative net ledger balance:
- an overpayment credits the ledger;
- later advance application credits/offsets the sale flow consistently;
- statement-period closing balance therefore provides the correct period-scoped advance.

Fix:
- `aef187b9` — derive statement advance from statement-period closing balance and remove the live-summary dependency;
- `e79146cf` — add focused period-advance regression test;
- `52511c09` — register the new unit regression.

No schema/data migration.

## Remaining items intentionally mapped to later CS tasks

These are not consolidation blockers and must not be mixed into INT-04:

- **CS02/CS03:** verify/fix non-Latin Unicode rendering in the handcrafted PDF font path;
- **CS03:** explicitly reject invalid date ordering (`dateFrom > dateTo`) and finish large-document/security hardening;
- **CS03:** review whether audit should record only successful PDF construction rather than pre-send generation intent;
- **CS05:** Mobile currently supplies a local fallback filename rather than adopting server Content-Disposition;
- **CS05:** Mobile currently exports all-time because its UI has no date-range controls; preserve until CS05 product parity decision;
- **CS03/CS06:** final plant-scope/RBAC and cancellation/reversal financial regression review.

## Result

**PASS with one defect fixed.**

The consolidated Statement implementation is safe to remain in the P0 integration baseline. Remaining work stays in CS00–CS07 after INT-13.
