# P2A-E13 Independent Review Findings & Final Retest Gates

This document records the independent backend, web/UIUX, and mobile review performed after the initial P2A-E13 implementation. It is a companion to `P2A-E13-LOCAL-QA-PLAYBOOK.md`, not a substitute for executing that playbook locally.

## Status semantics

- **FIXED IN BRANCH** means the code defect was identified and corrected on `feature/p2a-e13-professional-invoice-billing-documents`.
- **LOCAL QA REQUIRED** means the fix still has to be compiled/run/tested in a developer IDE against a disposable/local QA database before merge.
- Do **not** mark this feature merge-ready merely because static review is complete.

## Backend review

### 1. Broken customer state-code reference in invoice identity trigger — FIXED IN BRANCH

Initial E13 SQL referenced `Customer.billingStateCode`, but that column does not exist. `billingAddress` exists from GST V2; buyer state code is already calculated by GST V2.

Fix:
- removed dependency on the nonexistent column;
- preserve `NEW.buyerStateCode` from GST V2;
- use the first two GSTIN digits only as a deterministic legacy fallback.

Required local retest:
- migrate a database containing the complete Phase-2 migration chain;
- create GST and Non-GST sales;
- verify `SaleTaxSnapshot` inserts succeed;
- verify buyer state code is preserved correctly.

### 2. Invoice totals represented only the visible page — FIXED IN BRANCH

The invoice register UI originally derived KPIs from the current page rows. On page size 20 this produced misleading `Total Invoices` / `Total Invoice Value` values.

Fix:
- server now computes aggregates across the complete filtered result set;
- active financial totals exclude cancelled invoices;
- cancelled count remains separately available;
- web consumes the server summary rather than reducing the current page.

Required local retest:
- create >20 invoices;
- verify page 1 and page 2 show identical full-filter KPIs;
- apply search/type/date/plant filters and compare API aggregate values with database totals;
- cancel an invoice and verify it is excluded from active money KPIs.

### 3. Invoice profile state could drift from state code/GST registration — FIXED IN BRANCH

Fix:
- backend validates a supplied state code against the selected state;
- backend derives the state code when omitted and the state is known;
- unrecognised state with no deterministic code is rejected;
- GST-registered plant profile state must match the effective GST registration state;
- readiness now includes `stateCode`.

Negative retest:
- valid state + matching code => pass;
- valid state + wrong code => 400;
- arbitrary/unknown state + no code => 400;
- GST registration state 27 + profile state/code 29 => 400;
- Supervisor/Staff attempting PUT => 403.

### 4. Profile auditability — FIXED IN BRANCH

Profile create/update is written with its audit log in the same transaction.

Required retest:
- create profile => `INVOICE_PROFILE_CREATED` audit;
- update profile => `INVOICE_PROFILE_UPDATED` audit with old/new values;
- force an audit-write failure in disposable QA if practical and verify profile transaction rolls back.

### 5. GET and PUT profile response contract mismatch — FIXED IN BRANCH

Both endpoints now return the same effective profile shape including `gstin`, `saved`, and `readiness`.

Required retest:
- compare GET response and successful PUT response JSON shape;
- web and mobile must not require a special response adapter after save.

## Document/PDF review

### 6. Long invoices could lose item rows — FIXED IN BRANCH

The previous simple PDF renderer stopped rendering item rows when vertical space became low.

Fix:
- real A4 multi-page output;
- continuation header;
- repeated item heading;
- wrapped item rows kept together where possible;
- totals moved to a new page when needed.

Required retest:
- 1, 5, 20, 50 and 70-line invoices;
- very long product names;
- very long business/customer names and addresses;
- verify first and last item are present in generated PDF.

### 7. Non-GST/Bill of Supply could show GST columns — FIXED IN BRANCH

GST V2 snapshots can contain zero tax fields, so field presence must not decide layout.

Correct document rules now:
- `TAX_INVOICE`: HSN + GST rate/tax breakdown;
- `BILL_OF_SUPPLY`: HSN/document identity, no GST amount columns;
- `NON_GST_INVOICE`: no GST columns.

Required retest on backend PDF, web detail/print, and mobile detail.

### 8. Cancelled invoice looked active in some document surfaces — FIXED IN BRANCH

Fix:
- PDF prints `CANCELLED / VOID` prominently;
- web detail and browser print show a void banner and `Payment: VOID`;
- mobile detail shows a prominent cancelled/void banner;
- original immutable document values remain available for history and are not recalculated.

Required retest:
- active invoice before cancellation;
- cancel sale through normal flow;
- reopen web/mobile detail;
- print and download PDF;
- confirm every surface unmistakably shows the document is void.

### 9. Amount in words divergence risk — FIXED IN BRANCH

A server-authoritative INR formatter is used from persisted decimal values, avoiding independent web/PDF calculations and JavaScript floating-point accounting.

Required unit/manual cases:
- 0;
- 1;
- 99.50;
- 1,000;
- 1,00,000;
- 1,00,00,000+;
- paise values.

## Web / UIUX review

### 10. No customer-facing way to maintain Business & Invoice Profile — FIXED IN BRANCH

Added responsive `Business & Invoice Profile` UI with:
- business/trade name;
- optional legal name;
- invoice address;
- state + state code as a single selection;
- PIN;
- phone/email;
- optional invoice terms;
- GSTIN read-only and controlled by GST Settings;
- text-first invoice header preview;
- no required logo/upload flow.

### 11. Profile editor could overwrite after failed initial load — FIXED IN BRANCH

Both web and mobile now fail closed if the current profile cannot load. No editable blank form is exposed until existing data is loaded successfully.

Required retest:
- simulate API 500/network failure on GET profile;
- verify Retry state only;
- verify save is impossible until profile loads.

### 12. Action hierarchy — VERIFIED / IMPLEMENTED

Keep the UX lean:
- `Download PDF` remains primary document action;
- `Print` remains secondary on detail view;
- no template designer, theme selector, public link, bulk ZIP, WhatsApp/email automation, or logo requirement in E13.

## Mobile review

### 13. Missing invoice-profile parity — FIXED IN BRANCH

Added native Business & Invoice Profile route and editor.

Rules:
- Owner/Manager only;
- online editing only;
- no offline queue for legal/business document identity changes;
- GSTIN read-only;
- state/state-code selected together;
- profile preview;
- existing invoices explicitly documented as immutable;
- role-aware entry from invoice register.

### 14. Mobile Non-GST/Bill of Supply showed GST detail because a GST V2 snapshot existed — FIXED IN BRANCH

Mobile now follows the same `documentType` rules as PDF/web instead of treating `taxSnapshot != null` as equivalent to a tax invoice.

Required retest:
- Tax Invoice;
- Bill of Supply;
- Non-GST invoice;
- cancelled instance of each applicable type.

## Snapshot immutability acceptance gate

This is the most important E13 regression test.

1. Configure invoice profile A and customer A.
2. Issue invoice A.
3. Capture API JSON, web print and PDF.
4. Change business name/address/contact/terms to profile B.
5. Change available customer identity fields.
6. Reopen invoice A.
7. Invoice A must continue showing the originally captured identity.
8. Issue invoice B.
9. Invoice B must show the new profile/customer identity.
10. Repeat once for GST and once for Non-GST.

A failure here is a **release blocker**.

## Security/tenant isolation acceptance gate

Must all pass:
- Tenant A cannot read Tenant B invoice by sale UUID.
- Tenant A cannot read Tenant B invoice PDF.
- Tenant A cannot read/update Tenant B invoice profile by plant UUID.
- user restricted from Plant B cannot manage Plant B profile;
- Supervisor may view invoices only as already permitted but cannot update profile;
- Staff/unsupported roles cannot update profile;
- request body tenant/user IDs, if supplied by a malicious client, must not override JWT tenant/user context.

## Known pre-existing follow-up, not an E13 merge blocker

The native invoice register currently obtains its underlying set through the existing sales-list flow, with an upper fetch boundary and client-side progressive display. E13 does not rewrite that subsystem because doing so safely requires a dedicated server-pagination/infinite-query change across the existing mobile sales register. This should be tracked separately if tenants are expected to browse substantially more than the current loaded record window on mobile.

This limitation must **not** be confused with E13 document identity correctness: individual invoice detail/PDF/profile flows remain server-authoritative.

## Final local commands / result policy

Run the exact commands in `P2A-E13-LOCAL-QA-PLAYBOOK.md` for backend, frontend and mobile. In addition:

- run the focused E13 amount-in-words tests;
- run the focused E13 PDF tests, including cancelled/void rendering;
- run backend typecheck/lint and the repository unit/integration/E2E suites specified by the playbook;
- run frontend tests and production build;
- run mobile verification/typecheck commands specified by the playbook;
- perform manual Web + Android document comparison using the same invoice IDs.

For every failure:
1. record the failing command/scenario;
2. identify root cause;
3. make the smallest safe fix on this feature branch;
4. rerun the targeted test;
5. rerun the affected regression suite;
6. update `P2A-E13-QA-REPORT-TEMPLATE.md` with evidence.

Do not write `PASS` for any command or scenario that was not actually executed.