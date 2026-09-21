# CS-R02 — Unified Customer Statement Final Certification

Status: **DONE — final financial/document/client parity review PASS at approved manual/static P0 level; focused backend/Web coverage committed/registered; executable combined regression remains REL02**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Scope certified

The existing Unified Customer Statement now has final P0 coverage for:

- opening balance;
- period debit/credit/closing;
- current outstanding;
- available customer advance;
- itemized finished-good sales;
- item name / size / quantity / rate / amount;
- transportation;
- GST;
- invoice number/reference;
- payments and payment method;
- reversed payments;
- debit/credit adjustments;
- canceled/voided sales;
- cancellation reversal ledger rows;
- one-page and multi-page PDF;
- server-generated PDF only;
- Web date-filter parity;
- Mobile all-time parity;
- server-authoritative filename/header behavior;
- tenant/Plant/BOLA negatives inherited from CS-R01;
- zero financial/stock side effects.

## Statement balance semantics

CS-R02 found and fixed an important presentation ambiguity.

BrickOps can legitimately hold:
- a positive customer receivable; and
- customer advance

at the same time.

These must not be netted into one misleading number.

Final export/PDF semantics are:

- `openingBalance` — signed ledger position before the selected accounting period;
- `closingBalance` — signed ledger position after selected-period ledger activity;
- `currentOutstanding` — authoritative `CustomerAccountSummary.currentOutstanding`;
- `availableAdvance` — authoritative `CustomerAccountSummary.availableAdvance`.

The PDF therefore presents:
- **Period Closing**;
- **Current Outstanding**;
- **Customer Advance**

independently where applicable.

Commits:
- `7a57753b` — preserve current outstanding and advance separately.
- `cf289ad2` — render due/advance independently.
- `8f849d56` — guarantee advance remains visible within bounded closing-summary layout.
- `3a888950` — unit coverage for one-page/multi-page, simultaneous due+advance and reversal display.
- `d68f108f` — clarify negative-closing advance derivation is fallback-only.

## Sale detail and historical snapshot authority

Customer Statement PDF remains sourced by:
`CustomerStatementService.getStatementExport()`.

For a Sale:
- InvoiceSnapshot is preferred when present;
- historical item name is preserved;
- Brick size/code is shown when available;
- quantity;
- rate;
- item amount;
- transportation;
- GST;
- invoice total;
- invoice number;
- sale status

are carried into the statement export.

No Web/Mobile renderer reconstructs these totals.

## GST coverage

CS-R02 adds focused integration coverage proving a GST V2 sale appears in the statement from the immutable invoice snapshot.

Covered:
- 10 × Rs 100 item;
- Rs 100 transport;
- Rs 1,000 item amount;
- Rs 198 GST;
- Rs 1,298 total;
- GST row in PDF;
- Transportation row;
- Invoice Total row;
- Brick size/code.

Commit:
- `ccde1910`.

Existing GST V2 integration suites remain authoritative for tax calculation/snapshot generation.

## Canceled Sale policy

Canceled sales remain in the historical statement rather than disappearing.

PDF behavior:
- sale invoice reference gets `(VOID)`;
- original item lines remain historically visible;
- explicit cancellation ADJUSTMENT ledger rows remain visible;
- canceled sale quantities are excluded from active **Material Supplied** summary.

This preserves audit history while avoiding cancelled quantities being presented as supplied material.

## Reversed Payment policy

The original payment ledger row remains historical.

CS-R02 now enriches statement export with:
`CustomerPayment.status`.

When status is REVERSED:
- type is shown as `PAYMENT REV`;
- reference gets `(REVERSED)`;
- detail explicitly states reversed;
- the compensating ADJUSTMENT remains separately visible.

This avoids requiring users to infer reversal only from a later ledger entry.

Commits:
- `70ca87b9`
- `85c57953`

## Adjustment / advance policy

Debit/credit adjustments are retained as ledger transactions.

Pure customer advance is shown independently from receivable outstanding.

Focused final lifecycle verifies:
- credit adjustment;
- debit adjustment;
- pure ADVANCE payment;
- current outstanding remains independent;
- available advance remains independently visible.

## Date-period policy

The current approved accounting-period policy is retained:

**Statement filters operate on immutable CustomerLedger posting timestamps.**

Sale/payment business dates are displayed as transaction detail dates but do not silently redefine historical ledger-period membership.

This policy is now explicitly covered in the CS-R02 final lifecycle:
- move an existing Sale ledger posting before the selected period;
- verify it becomes opening balance;
- verify selected-period transactions exclude that Sale;
- verify period closing remains deterministic;
- verify current outstanding/advance remain authoritative current account values.

No schema or historical date semantics were changed during final certification.

## One-page / multi-page PDF

Unit coverage proves:

### One page
- normal statement emits `Page 1 of 1`.

### Multi page
90 payment rows:
- first reference visible;
- final reference visible;
- Page 1 and Page 2 markers present;
- statement headers continue;
- no silent tail truncation.

Existing PDF resource bounds from CS-R01 remain:
- max 5,000 ledger rows;
- max 20,000 item lines.

## Web parity

Web:
- JSON statement uses selected date filters;
- PDF download passes the exact same active date filters;
- Print also downloads the same backend PDF;
- no client-side statement PDF renderer;
- object URLs are revoked;
- server `filename*=UTF-8''...` is preferred over ASCII fallback.

Commits:
- `1d61d40a` — Web UTF-8 server filename parity.
- `ab7c27ed` — Web regression coverage for date filters + UTF-8 filename.

## Mobile parity

Mobile:
- statement period is explicitly labelled **All time**;
- PDF is downloaded from the exact backend endpoint:
  `/customer-statements/:customerId/pdf`;
- no Mobile PDF renderer;
- authenticated download refreshes token on 401;
- server Content-Disposition filename is honored when present;
- local fallback remains only when server filename is absent;
- native share uses downloaded backend bytes.

Commits:
- `8aaf5f7d` — make Mobile all-time statement period explicit.
- `a39910a9` — honor backend authenticated-file filenames.

## Unified PDF identity

There is one authoritative PDF:
`buildCustomerStatementPdf(getStatementExport(...))`.

Web and Mobile both consume the same server endpoint.
No duplicate Web/Mobile document renderer was added.

## CS-R01 security inherited

CS-R02 retains all CS-R01 protections:
- one central statement authority;
- Owner tenant-wide access;
- safe non-Owner all-sale-Plant rule;
- no misleading partial statements;
- unallocated financial record policy;
- BOLA;
- invalid date-order rejection;
- large-document guard;
- safe PDF headers;
- audit-after-render;
- Unicode no-corruption fallback;
- zero ledger/stock/payment mutations.

## Final focused lifecycle coverage

New:
`backend/tests/integration/customer-statement-final.csr02.integration.test.ts`

Registered in:
`backend/tests/integration/index.test.ts`

Coverage includes:

```text
itemized NON-GST Sale + transport
→ customer payment
→ reverse payment
→ credit adjustment
→ debit adjustment
→ pure customer advance
→ second Sale
→ cancel second Sale
→ verify current outstanding + advance
→ verify JSON/export parity
→ verify invoice item/size/qty/rate/amount/transport
→ verify reversed-payment metadata
→ verify canceled Sale + reversal adjustment
→ verify canceled quantity excluded from material summary
→ verify PDF VOID / PAYMENT REV / due / advance
→ move original ledger posting outside date period
→ verify opening + closing period math
→ filtered backend PDF
→ verify no ledger/sale/payment/account/stock mutation
```

Additional GST flow:
```text
GST V2 registration/profile
→ GST Sale
→ immutable invoice snapshot
→ Customer Statement export
→ GST/transport/item/total parity
→ server PDF rows
```

Commits:
- `1740b259`
- `bf5a59e0`
- `2f236d62`
- `1f1e8ee9`
- `ccde1910`

## Side-effect certification

Statement read/PDF generation does not alter:
- CustomerLedger;
- Sale;
- CustomerPayment;
- CustomerAccountSummary;
- FinishedGoodsStock;
- MaterialStock;
- invoices;
- payment allocation truth.

Only successful document-generation audit is permitted.

The final lifecycle snapshots financial/stock state before/after backend PDF generation and asserts equality.

## Branding

The Customer Statement remains plant-owner/business branded.

It does not contain:
- BrickOps branding;
- JASIQ Labs branding;
- generated-by platform attribution.

## Unicode limitation carried from CS-R01

Current Type1 PDF renderer uses deterministic `[U+XXXX]` fallback for unsupported non-Latin glyphs.

This is safe/no-corruption behavior, **not native Hindi/Arabic/Urdu glyph rendering**.

Native embedded-font rendering is not claimed as part of CS-R02.

## Execution statement

Per BrickOps execution instructions:
- no CI;
- no GitHub Actions/workflow changes;
- focused automated suites are committed/registered but **not claimed as executed** in this GitHub-only work session.

Manual/static review of backend math, invoice sourcing, cancellation/reversal semantics, Web/Mobile endpoint parity, file behavior and side effects: **PASS**.

## Result

**CS-R02 DONE.**

**Unified Customer Statement / PDF P0 workstream is complete: CS-R01 + CS-R02 DONE.**

Next:
**W-R01 — Customer Communication Source Security & Document Alignment**.
