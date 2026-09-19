# W-R01 — Customer Communication Source Security & Document Alignment Certification

Status: **DONE — source authorization/document alignment implemented; focused integration/unit coverage committed and registered; executable combined regression remains W-R02/REL02**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Scope

W-R01 closes the residual security/document-source alignment gaps for the existing customer communication implementation.

It does **not** add:
- Meta WhatsApp Business API;
- delivered/read webhooks;
- Order sharing;
- Challan sharing;
- communication-owned invoice/statement/payment calculations.

The communication layer remains a thin orchestration/share-intent layer over authoritative source modules.

## Source authority

### Statement / Outstanding Reminder

Statement and reminder authorization reuse:
`CustomerStatementService.authorizeStatementAccess()`.

There is no separate customer-statement authorization implementation inside communication.

This inherits CS-R01:
- tenant BOLA protection;
- Owner tenant-wide authority;
- non-Owner all-sale-Plant rule;
- fail-closed unallocated financial policy;
- no misleading partial statement.

### Invoice

Invoice share authorization calls:
`InvoiceService.getInvoice(tenantId, userId, saleId)`.

Invoice read/PDF/list/profile now use the same canonical A05 Plant authority:
- `resolveOperationalPlantScope()`;
- `assertOperationalPlantAccess()`.

Removed legacy rule:
`if user has no memberships, effectively treat as global`.

Final policy:
- Owner: explicit all-Plant operational authority;
- every non-Owner: active UserPlant memberships only;
- zero active memberships: zero invoice Plant visibility;
- wrong Plant: 403 `PLANT_ACCESS_FORBIDDEN`.

Commits:
- `909d3cc1` — canonical InvoiceService Plant scope.
- `88345c3e` — canonical invoice-profile Plant scope.
- `a2cc8b51` — explicit zero-membership regression coverage.

### Payment Receipt

Payment receipt share authorization calls:
`CustomerPaymentReceiptService.getReceipt()`.

Receipt source scope is derived from:
- cashier Plant, when present;
- allocated Sale Plants.

For non-Owner users:
- all referenced Plants must be in canonical operational scope;
- if no Plant provenance exists at all, receipt access fails closed with:
  `PAYMENT_RECEIPT_SCOPE_UNVERIFIABLE`.

Owner remains allowed to view tenant-wide unallocated/pure-advance receipts.

Commit:
- `cd4610d3`.

This prevents a tenant-wide/unallocated payment from accidentally becoming visible to arbitrary non-Owner users.

## Communication layer does not duplicate authorization

`CustomerCommunicationService.authorizeShare()` delegates:

- INVOICE → `InvoiceService.getInvoice()`;
- PAYMENT_RECEIPT → `CustomerPaymentReceiptService.getReceipt()`;
- STATEMENT → `CustomerStatementService.authorizeStatementAccess()`;
- OUTSTANDING_REMINDER → `reminderPreview()` which itself uses statement authority.

ORDER/CHALLAN continue to fail with:
`COMMUNICATION_SOURCE_UNAVAILABLE`

because their owning source domains are outside approved P0 scope.

## No communication-specific financial truth

Communication does not calculate invoice totals, statement balances, payment allocations or receipt truth independently.

It reads authoritative source values:

- statement → CustomerLedger / CustomerAccountSummary through CustomerStatementService;
- reminder → authoritative CustomerAccountSummary.currentOutstanding after statement authorization;
- invoice → immutable InvoiceSnapshot / GST tax snapshot through InvoiceService;
- receipt → CustomerPayment + allocations + authoritative current CustomerAccountSummary through CustomerPaymentReceiptService.

The communication service only:
- formats reminder message text;
- validates source access;
- records `SHARE_INITIATED` after authorization.

## Shared customer-document text path

W-R01 found that Invoice and Receipt PDFs still used raw UTF-8 text inside Standard Type1 Helvetica PDF literals while Statement had already hardened this.

A single shared utility now exists:

`backend/src/shared/pdf/type1-text.ts`

Used by:
- Customer Statement PDF;
- Invoice PDF;
- Customer Payment Receipt PDF.

Behavior:
- control characters removed;
- Rupee symbol normalized to `Rs `;
- en/em dash normalized;
- ASCII preserved;
- Latin diacritics transliterated where safe;
- unsupported original code points represented deterministically as `[U+XXXX]`;
- PDF literal backslash/parenthesis escaping centralized.

This is the same no-corruption policy certified in CS-R01.

Commits:
- `4eba24f0` — shared Type1 PDF text utility.
- `957eaec8` — Statement uses shared path.
- `037aaf2a` — Invoice uses shared path.
- `eb340a95` — Receipt uses shared path.
- `8a291287` — Invoice Unicode regression.
- `fdc579b4` — Receipt Unicode regression.

Important limitation remains:
- unsupported Hindi/Arabic/Urdu glyphs are represented safely as code-point fallback;
- native embedded-font glyph rendering is not claimed.

## Share audit ordering

`SHARE_INITIATED` is written only **after** source authorization succeeds.

Denied invoice/receipt shares do not create a successful share-intent audit.

The stored delivery state remains:
`UNKNOWN_NATIVE_SHARE`.

No delivered/read claim is made.

## Focused integration coverage

New:
`backend/tests/integration/customer-communication-source-security.wr01.integration.test.ts`

Registered in:
`backend/tests/integration/index.test.ts`.

Coverage:

### Wrong-Plant Manager

Plant A contains:
- customer Sale / Invoice;
- allocated customer Payment.

Manager has only Plant B.

Verified denied:
- Invoice JSON;
- Invoice PDF;
- Invoice share;
- Payment Receipt;
- Payment Receipt share;
- Invoice Profile Plant A;
- Invoice list explicitly requesting Plant A.

All return source-level Plant authorization failure.

Denied share attempts create no `SHARE_INITIATED` audit.

After granting Plant A membership:
- Invoice read works;
- Receipt read works;
- Invoice share works;
- Receipt share works;
- deliveryStatus stays `UNKNOWN_NATIVE_SHARE`.

### Zero-membership Manager

Verified:
- invoice list returns zero records;
- direct invoice access returns 403.

This locks the removal of the old zero-memberships-global behavior.

### Unallocated pure advance

Payment has:
- no cashier Plant;
- no Sale allocation.

Manager is denied:
- receipt;
- receipt share;

with `PAYMENT_RECEIPT_SCOPE_UNVERIFIABLE`.

Owner can still view the receipt and authoritative advance amount.

Commits:
- `4c43b20a`;
- `0811ab82`;
- `a2cc8b51`.

## Branch safety

At final W-R01 static review:

- base: `release/phase-2` at `fe468f426923d04e36dcaf486efc9f0fb286fdad`;
- integration branch: ahead;
- **behind_by: 0**.

No CI or GitHub workflow files were added or modified for this task.

## Execution statement

Per BrickOps execution rules:
- no CI;
- no GitHub Actions/workflow changes;
- focused tests are committed and registered but are **not claimed as executed** in this GitHub-only session.

Manual/static security, source authority, document-text, audit-order and branch review: **PASS**.

## Result

**W-R01 DONE.**

Next:
**W-R02 — Final WhatsApp / Native Share Certification**.
