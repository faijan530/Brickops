# CS-R01 — Customer Statement Security & Document Hardening Certification

Status: **DONE — centralized authorization/document hardening implemented; focused integration coverage committed/registered; executable regression remains REL02**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Scope

CS-R01 closes only the residual security/document gaps around the existing authoritative Customer Statement calculation/export flow.

It does **not** rebuild:
- customer ledger calculation;
- opening/closing/outstanding/advance math;
- sale/payment/adjustment sourcing;
- Web/Mobile statement data model;
- PDF business layout.

## One central statement authority

`CustomerStatementService.authorizeStatementAccess()` is now the single authority reused by:
- JSON statement view;
- PDF export;
- statement share initiation;
- outstanding reminder preview.

Inputs:
- authenticated tenantId;
- authenticated userId;
- customerId.

No endpoint trusts client-supplied tenant identity.

Commits:
- `4ef62979` — centralized statement authority/resource guards.
- `39ab7590` — expose authority for approved internal reuse.
- `39a06659` — communication/reminder inherits central authority.
- `b63dae4d` — statement controller passes authenticated user.

## Tenant-wide / Plant-scope policy

CustomerLedger is tenant/customer-wide and does not carry Plant identity.
Payments/adjustments may therefore be unallocated to a Plant.

BrickOps must never fabricate a partial customer balance.

Policy:

### Owner
Owner retains explicit tenant-wide statement authority.

### Non-Owner
The service derives all historical Sale Plant IDs for that customer.

Access is allowed only when:
- at least one Sale Plant provides trustworthy financial provenance; and
- **every** Sale Plant belongs to the caller’s canonical operational Plant scope.

If any historical Sale belongs to an inaccessible Plant:
- 403 `CUSTOMER_STATEMENT_PLANT_SCOPE_FORBIDDEN`.

If the customer has tenant-wide financial entries but no Sale Plant provenance:
- 403 `CUSTOMER_STATEMENT_SCOPE_UNVERIFIABLE`.

This intentionally fails closed rather than presenting a misleading partial balance.

Once all Sale Plants are authorized, tenant-wide/unallocated payment/adjustment ledger entries remain included so the full balance remains correct.

## BOLA / tenant isolation

Customer lookup always includes authenticated tenantId.

A guessed customer UUID from another tenant resolves as:
- 404 `CUSTOMER_NOT_FOUND`.

No foreign customer existence is disclosed.

## Date validation

Statement query validation is strict.

Rejected:
- invalid ISO datetime;
- `dateFrom > dateTo`;
- unexpected query keys.

Service-level range parsing also rejects invalid/reversed ranges for internal callers.

Commit:
- `57590565`.

## Large statement / resource policy

PDF export is bounded before expensive document materialization:

- max ledger rows: **5,000**;
- max sale item lines: **20,000**.

Overflow:
- HTTP 413;
- `CUSTOMER_STATEMENT_EXPORT_TOO_LARGE`;
- user message asks for a smaller date range;
- no PDF-generation audit is written;
- no financial/stock state changes.

Normal JSON statement view remains paginated and bounded by existing pageSize limits.

## PDF Unicode safety

Current PDF renderer uses Standard Type1 Helvetica and has **no embedded Unicode font**.

CS-R01 does not add an unverified PDF/font dependency because the backend uses `npm ci` and there is no existing Unicode-capable PDF/font package in the lockfile.

Safety behavior:
- ASCII renders normally;
- Latin diacritics are transliterated to ASCII when possible;
- unsupported non-Latin characters are never written as raw UTF-8 bytes into a Type1 literal string;
- every unsupported original code point is emitted deterministically as `[U+XXXX]`.

This prevents corrupt/invalid PDF text and preserves exact original non-Latin code points in a readable diagnostic form.

Important limitation:
- this is **Unicode-safe fallback**, not native glyph rendering for Hindi/Arabic/Urdu;
- Web/Mobile statement JSON retains the original Unicode strings;
- native-script PDF glyph rendering requires a future approved embedded-font dependency + lockfile update.

Commits:
- `9edf2759`
- `89c63f21`

## PDF headers / filenames

PDF response now includes:
- `Content-Type: application/pdf`;
- `Content-Disposition` with safe ASCII `filename=`;
- RFC 5987 UTF-8 `filename*=`;
- `Cache-Control: no-store`;
- `X-Content-Type-Options: nosniff`;
- exact `Content-Length`.

Unsafe filename characters/control bytes are stripped or replaced.

Commit:
- `4994dc60`.

## Successful-generation audit timing

PDF audit is written only **after**:
1. authorization succeeds;
2. statement export succeeds;
3. PDF bytes are successfully rendered.

Audit includes:
- customerId;
- requested period;
- transactionCount;
- rendered byteLength.

Oversized/failed exports do not create a successful PDF-generation audit.

The statement JSON audit remains after successful statement retrieval.

## Read-only integrity

Statement view/export/share authorization does not mutate:
- CustomerLedger;
- Sale;
- CustomerPayment;
- CustomerAccountSummary;
- FinishedGoodsStock;
- MaterialStock;
- payment truth;
- stock truth.

Only permitted audit/share-intent rows are written after successful operations.

## Focused integration coverage

New:
`backend/tests/integration/customer-statement-security.csr01.integration.test.ts`

Registered in:
`backend/tests/integration/index.test.ts`

Coverage:
- customer with sales in Plant A + Plant B;
- Manager with only Plant A denied statement view;
- same Manager denied PDF;
- same Manager denied STATEMENT share;
- same Manager denied reminder preview;
- denied operations create no statement/share audit;
- Manager granted both Sale Plants can view full statement;
- unallocated payment remains present once all sale Plants are authorized;
- payment-only/no-sale-provenance customer denied to non-Owner;
- Owner can still view payment-only full statement;
- cross-tenant Customer BOLA;
- invalid date ordering;
- Unicode customer name PDF;
- UTF-8 filename header;
- cache/nosniff/content-length headers;
- unsupported script deterministic code-point fallback;
- successful PDF audit count increments;
- statement generation does not change ledger/sales/payment/account-summary/finished-stock truth;
- >5,000-row export rejected with 413;
- oversized export creates no PDF audit;
- direct service oversized export rejects with same policy.

Commits:
- `f0677eae`
- `96cd333b`
- `a6da5d25`

Existing export regression adapted to authenticated authority:
- `3f00c88a`.

## Execution statement

Per BrickOps execution rules:
- no CI;
- no GitHub Actions/workflow changes;
- focused tests are committed and registered but are **not claimed as executed** in this GitHub-only session.

Manual/static authority, BOLA, Plant scope, document, resource, audit and no-mutation review: **PASS**.

## Result

**CS-R01 DONE.**

Next:
**CS-R02 — Final Unified Customer Statement Certification**.
