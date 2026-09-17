# P2A-E13 — Print vs Download PDF Parity Checklist

This checklist exists because the pre-E13 invoice flows could diverge: one path could look acceptable while another could show BrickOps branding or a plain receipt-style document. These checks are mandatory before merge/release.

## Goal

For the same issued invoice, **Print**, **Download PDF**, and **mobile PDF share/download** must represent the same customer document identity and financial facts.

Newly issued invoices must render seller identity from the immutable issued snapshot. Legacy invoices that predate seller identity snapshotting may use the current Business & Invoice Profile only as a display fallback; this must never rewrite historical tax or financial values.

## Critical regression checks

### 1. Tenant branding / seller identity

Use a real local-QA tenant whose business name is clearly NOT `BrickOps`.

Verify all three paths:

1. Web invoice detail → Print preview.
2. Web invoice detail → Download PDF.
3. Mobile sale/invoice detail → Share/Download invoice PDF.

PASS only when:

- tenant Business / Trade Name is shown;
- legal name is shown when configured and different;
- seller address is correct;
- GSTIN/state code are correct for GST documents;
- phone/email are shown when configured;
- **`BrickOps` does not appear anywhere as the seller/customer-facing invoice brand**;
- there is no broken/empty logo placeholder when no tenant logo exists.

### 2. No dummy receipt fallback

Create/locate:

- GST Tax Invoice;
- Bill of Supply;
- Non-GST Invoice;
- legacy GST invoice where available;
- legacy Non-GST invoice where available.

Expected titles:

- `TAX INVOICE`
- `BILL OF SUPPLY`
- `NON-GST INVOICE` / `INVOICE` as appropriate
- legacy GST: `GST INVOICE` / legacy indicator is acceptable

FAIL if a customer invoice falls back to `SALES RECEIPT`, a generic BrickOps receipt, or any placeholder/demo document title.

### 3. Print / PDF data parity

For the same invoice compare, field by field:

- seller business/legal name;
- seller address;
- GSTIN and state code;
- invoice number;
- invoice date;
- customer name;
- customer address/mobile/email where available;
- customer GSTIN;
- place of supply;
- every item name;
- HSN when applicable;
- quantity;
- rate;
- taxable value when applicable;
- GST rate and CGST/SGST/IGST when applicable;
- subtotal/items total;
- transportation charge;
- taxable amount;
- GST totals;
- grand total;
- amount in words;
- paid amount;
- outstanding amount;
- invoice terms/notes;
- cancelled/void status.

Any value mismatch between Print and Download PDF is a blocker.

### 4. Active-plant switch regression

This specifically protects against the old client-side fallback problem.

1. Open an invoice issued for Plant A.
2. Switch the application's active plant to Plant B if the UI permits this without closing the invoice route, or reproduce through navigation/cache.
3. Re-open the Plant A invoice through an authorized flow.
4. Print and Download PDF.

PASS only if Plant A / the issued seller identity remains on the invoice. The document must never substitute Plant B merely because it is currently selected in the UI.

### 5. Legacy invoice behavior

For an invoice created before E13 seller-identity snapshotting:

- document must remain renderable;
- it must never show hardcoded `BrickOps` seller branding;
- web may explicitly indicate that seller display identity is a current-profile fallback;
- historical invoice amounts, customer snapshot, tax snapshot and invoice number must remain unchanged;
- no migration/backfill may invent historical seller identity and persist it as if it were original.

### 6. PDF visual-quality gate

Download PDF and inspect the actual rendered A4 document, not just extracted text.

Expected baseline:

- clear tenant business header;
- invoice title and invoice number/date visually obvious;
- boxed/structured Bill To and payment-status context;
- aligned item columns rather than an unformatted text receipt;
- GST columns only on Tax Invoice;
- HSN retained on Bill of Supply without meaningless GST amount columns;
- Non-GST invoice does not show meaningless GST columns;
- Grand Total visually dominant;
- amount in words readable;
- terms/notes readable;
- no clipping/overlap;
- no black-square/broken glyphs;
- no application navigation/buttons inside PDF;
- no `BrickOps` placeholder seller identity.

### 7. Long invoice / pagination

Test at minimum:

- 1 item;
- 10 items;
- 30 items;
- 50+ items.

PASS only when:

- every item is present;
- continuation pages identify business + invoice;
- table headings repeat on new pages;
- no row disappears at a page boundary;
- summary appears after all items;
- Grand Total is not clipped;
- terms/footer are not clipped.

### 8. Cancelled invoice

For a cancelled/reversed sale:

- Print shows `CANCELLED / VOID`;
- PDF shows `CANCELLED / VOID`;
- mobile detail identifies it as cancelled/void;
- original issued financial values remain visible for history;
- document is not presented as an active receivable;
- active invoice financial KPI totals exclude the cancelled amount according to existing BrickOps semantics.

## Evidence to retain

Attach to the QA report:

- screenshot of Print preview header + totals;
- downloaded PDF for the same invoice;
- mobile share/download screenshot;
- one multi-page PDF;
- one Non-GST PDF;
- one GST Tax Invoice PDF;
- one cancelled invoice PDF;
- exact invoice number(s) used;
- exact local commands/test results.

Do not mark this parity gate PASS based only on code review. It requires local runtime verification with real QA data after applying the E13 migration.
