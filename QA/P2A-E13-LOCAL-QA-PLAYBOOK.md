# P2A-E13 — Local Build, Run & QA Playbook

**Feature:** Professional Invoice, Billing Profile & Document UX  
**Branch:** `feature/p2a-e13-professional-invoice-billing-documents`  
**Base:** `release/phase-2`  
**Authoritative spec:** Confluence P2A-E13 PRD + DLD  
**Tax authority:** P2A-E11 remains authoritative for GST calculation, HSN, tax snapshots, place of supply and historical tax immutability.

---

## 1. Purpose

This document is for a real developer/QA engineer running BrickOps locally in an IDE. It defines how to:

1. prepare a clean local environment;
2. build and run backend/frontend/mobile;
3. execute automated verification;
4. test all important positive, negative, authorization, regression and document-rendering scenarios;
5. diagnose failures;
6. fix defects safely;
7. retest until the feature is genuinely production-ready.

Do not use this as a checkbox-only document. Record actual evidence in `P2A-E13-QA-REPORT-TEMPLATE.md`.

---

# PART A — LOCAL ENVIRONMENT

## 2. Prerequisites

Recommended common toolchain:

- Git
- Node.js **22.13+** (satisfies the mobile app requirement and is suitable for running all three workspaces)
- npm 10.x
- PostgreSQL compatible with the project/Prisma schema
- Chrome/Chromium for print/PDF inspection
- Android Studio + Android emulator if mobile verification is performed

Optional but useful:

- Postman/Bruno/curl for negative API/security cases
- a PDF viewer that shows page boundaries precisely

### Safety rule

Use a **local/disposable QA database only**.

Never point local QA at the production Neon database or any database containing real tenant financial data.

---

## 3. Checkout the correct branch

```bash
git fetch origin
git checkout feature/p2a-e13-professional-invoice-billing-documents
git pull --ff-only origin feature/p2a-e13-professional-invoice-billing-documents
git status
```

Expected:

```text
On branch feature/p2a-e13-professional-invoice-billing-documents
working tree clean
```

Record the tested commit:

```bash
git rev-parse HEAD
```

Do not QA a dirty tree without recording exactly what uncommitted changes are being tested.

---

## 4. Backend setup

From repository root:

```bash
cd backend
npm ci
```

Create local env:

macOS/Linux:

```bash
cp .env.example .env
```

PowerShell:

```powershell
Copy-Item .env.example .env
```

Minimum local values should remain equivalent to:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/brickops?schema=public"
PORT=4000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000
```

Use strong local JWT secrets. Keep billing provider as the development/test provider unless a specific payment-provider test is explicitly required.

### Database preparation

Create a fresh local database, for example `brickops_e13_qa`.

Point `DATABASE_URL` to that database.

Then:

```bash
npx prisma generate
npx prisma migrate deploy
npm run prisma:check
```

`prisma migrate deploy` is preferred for QA because QA should apply committed migrations, not silently create a new migration.

If implementation legitimately introduces a new Prisma migration, the developer creates/reviews that migration before QA; QA then applies the committed migration to a clean database.

### Backend local start

```bash
npm run dev
```

Expected API base:

```text
http://localhost:4000/api/v1
```

Keep this terminal running.

---

## 5. Frontend setup

New terminal:

```bash
cd frontend
npm ci
```

Create local env:

macOS/Linux:

```bash
cp .env.example .env.local
```

PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Confirm:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1
```

Start:

```bash
npm run dev
```

Expected web app:

```text
http://localhost:3000
```

---

## 6. Mobile setup / regression verification

P2A-E13 is primarily invoice/profile/web/PDF work, but mobile sales/invoice behavior must not regress.

```bash
cd mobile
npm ci
```

Create env if needed:

```bash
cp .env.example .env
```

For Android emulator use:

```env
EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:4000/api/v1
```

For physical device use the developer machine LAN IP rather than `localhost`.

Run verification:

```bash
npm run verify
```

Run Android if manual mobile regression is required:

```bash
npm run android
```

---

# PART B — AUTOMATED BASELINE GATES

## 7. Backend gates

From `backend/`:

```bash
npm run lint
npm run test:unit
npm run test:integration
npm run test:e2e
npm run build:compile
npm run prisma:check
```

Record each separately.

Do not hide a failing integration test because unit tests pass.

For a schema/migration change also verify a **fresh database** can apply all committed migrations.

---

## 8. Frontend gates

From `frontend/`:

```bash
npm test
npm run build
```

`npm run build` already performs TypeScript checking before the Next production build.

If lint is available/working in the local environment, also run:

```bash
npm run lint
```

If the repository's current Next version makes that legacy lint command unusable, record the exact failure rather than silently calling it PASS.

---

## 9. Mobile regression gate

From `mobile/`:

```bash
npm run verify
```

This includes typecheck, lint and the mobile core tests defined by the project.

---

# PART C — TEST DATA

## 10. Prepare controlled QA tenants

Create at least these data contexts in the local QA database:

### Tenant A — complete GST profile

- GST registered
- valid test GSTIN format accepted by current app validation
- Maharashtra / state code 27
- complete business address
- phone + email
- **no logo**
- at least one GST-ready sellable finished good
- if current feature set supports it, one GST-ready sellable purchased material

### Tenant B — separate tenant

Used exclusively to test tenant isolation.

### Tenant C — incomplete business invoice profile

Used to validate readiness/error behavior.

### Customers

Create at least:

1. GST customer in Maharashtra (intra-state)
2. GST customer in another state (inter-state)
3. non-GST/unregistered customer
4. customer with very long business name/address
5. customer with minimal optional contact data

### Invoice quantities/data

Prepare sales that produce:

- paid invoice
- partially paid invoice
- unpaid invoice
- GST intra-state invoice
- GST inter-state invoice
- non-GST invoice
- invoice with discount/charges if current sale model supports them
- invoice with long text
- enough line/item representation to test long/multi-page document behavior where the current sale model supports multiple rows

If the current BrickOps sale model is still one sellable item per sale, do **not** invent unsupported multi-line sale behavior. Test the maximum supported current structure and separately validate that rendering code would not clip repeated/long content.

---

# PART D — BUSINESS & INVOICE PROFILE QA

## 11. Positive scenarios

### E13-PROFILE-P01 — Open profile

Steps:
1. Login as authorized Owner/Admin.
2. Navigate to Settings → Business & Invoice Profile.
3. Confirm current authoritative fields are loaded.

Expected:
- tenant-scoped data only;
- no unrelated GST calculation configuration duplicated unnecessarily;
- clear required/optional labels.

### E13-PROFILE-P02 — Save complete profile

Enter:
- business/trade name
- legal name if different
- address line 1
- optional address line 2
- city
- optional district
- state
- state code if applicable
- PIN
- phone
- email
- short invoice terms

Expected:
- save succeeds;
- refresh returns saved values;
- invoice uses saved display identity for a newly issued invoice.

### E13-PROFILE-P03 — No logo

Tenant has no logo.

Expected invoice:
- no broken image;
- no empty logo frame;
- business name becomes the strong top identity;
- layout remains aligned.

### E13-PROFILE-P04 — Optional phone/email absent

Clear optional phone/email where product permits.

Expected:
- profile remains valid if all required identity/tax information is present;
- invoice does not render dangling separators such as `| Email:` with blank data.

---

## 12. Negative profile scenarios

### E13-PROFILE-N01 — Missing business name

Expected:
- client validation and/or backend rejects according to contract;
- no partial corrupt save.

### E13-PROFILE-N02 — Missing required address/PIN/state

Expected:
- appropriate validation/readiness warning;
- GST document must not silently fabricate required seller identity.

### E13-PROFILE-N03 — invalid email/phone/PIN/state-code format

Expected:
- validation error where validation exists in approved model;
- backend remains authoritative and does not trust client-only validation.

### E13-PROFILE-N04 — oversized terms/note

Try text beyond the allowed UI/backend limit.

Expected:
- safe validation error;
- no DB truncation ambiguity;
- no PDF renderer crash.

### E13-PROFILE-N05 — script/HTML injection

Examples:

```text
<script>alert(1)</script>
<img src=x onerror=alert(1)>
```

Expected:
- rendered as harmless text or rejected;
- never executed in web invoice or PDF generation.

### E13-PROFILE-N06 — unauthorized role updates profile

Expected:
- server returns 401/403 as appropriate;
- no database change even if request is manually forged.

---

# PART E — SNAPSHOT IMMUTABILITY QA

## 13. Seller identity snapshot

### E13-SNAP-P01

1. Set Tenant A seller identity to `ABC Bricks`, Pune address, GSTIN X.
2. Issue Invoice A.
3. Save PDF/evidence.
4. Change live tenant identity to `ABC Industries`, Mumbai address, GSTIN/profile Y only through valid settings/GST workflow.
5. Reload Invoice A.
6. Download Invoice A again.
7. Create Invoice B.

Expected:
- Invoice A still shows the identity captured when it was issued;
- Invoice B uses the new valid identity;
- financial totals on Invoice A are unchanged.

## 14. Customer identity snapshot

### E13-SNAP-P02

1. Issue Invoice C to `XYZ Construction`, address/GSTIN X.
2. Edit the customer master name/address/GSTIN through valid customer flow.
3. Reload/download Invoice C.
4. Issue Invoice D.

Expected:
- Invoice C retains old customer identity;
- Invoice D uses updated customer identity;
- no ledger/payment/stock duplication.

## 15. Concurrency sanity

Where practical:

1. open profile/customer edit in one session;
2. prepare invoice in another;
3. modify profile before final confirmation;
4. confirm sale.

Expected:
- backend snapshots authoritative identity at confirmation time according to implementation contract;
- no asynchronous race causing random identity versions.

---

# PART F — INVOICE DOCUMENT QA

## 16. Positive rendering scenarios

For every applicable scenario inspect **web detail + Print preview + downloaded PDF**.

### E13-DOC-P01 — GST intra-state

Expected:
- correct document title;
- seller identity;
- customer identity;
- invoice no/date;
- HSN;
- taxable value;
- CGST + SGST from P2A-E11 snapshot;
- total tax;
- grand total;
- paid/outstanding;
- amount in words.

### E13-DOC-P02 — GST inter-state

Expected:
- place of supply;
- IGST instead of meaningless CGST/SGST values;
- no independent UI recalculation.

### E13-DOC-P03 — Non-GST

Expected:
- correct non-GST document terminology according to current saved document type;
- no meaningless zero-valued GST columns by default;
- totals/payment status remain correct.

### E13-DOC-P04 — Paid

Expected:

```text
Paid = Grand Total
Outstanding = 0
Status = PAID
```

### E13-DOC-P05 — Partial

Expected:

```text
0 < Paid < Grand Total
Outstanding = Grand Total - authoritative paid amount
Status = PARTIAL
```

### E13-DOC-P06 — Unpaid

Expected:
- paid zero/current authoritative amount;
- full due;
- clear unpaid/due status.

### E13-DOC-P07 — Amount in words

Test values around:
- 0
- 1
- 99
- 100
- 999
- 1,000
- 1,00,000
- crore boundary if supported amount range permits
- decimal/paise values if invoice totals can contain paise

Expected:
- Indian numbering words;
- corresponds exactly to persisted final grand total;
- does not alter numeric totals.

### E13-DOC-P08 — Long identity text

Use long business/customer names and multi-line addresses.

Expected:
- no overlap;
- no clipping;
- invoice title/number stays readable;
- PDF remains printable.

### E13-DOC-P09 — Terms absent/present

Expected:
- no large awkward blank footer when absent;
- safe readable text when present.

---

## 17. PDF / print-specific QA

### E13-PDF-P01 — no application chrome

Expected Print/PDF must not include:
- sidebar
- top navigation
- back button
- download button
- app-only cards/controls

### E13-PDF-P02 — A4

Validate at normal print scaling:
- A4 portrait default;
- sensible margins;
- no clipped right edge;
- no text below page boundary;
- totals remain readable.

### E13-PDF-P03 — multiple pages / long content

Expected:
- no duplicated totals;
- no footer covering content;
- table/list headings repeat where renderer supports it;
- content does not disappear between pages.

### E13-PDF-P04 — filename/content type

Using browser network tab or API client:
- response is PDF;
- correct content type;
- filename is safe and meaningful;
- failed generation does not return an HTML error pretending to be a PDF.

### E13-PDF-P05 — parity

For the same invoice compare web, print and PDF values field-by-field:
- seller
- customer
- invoice no/date
- item/rate/quantity
- tax values
- grand total
- paid
- outstanding

Any value mismatch is a defect.

---

# PART G — INVOICE LIST & SUMMARY QA

## 18. List actions

Expected:
- invoice row/number opens detail;
- View remains understandable;
- Download PDF is available without clutter;
- Print is primarily on detail;
- mobile layout has no unusable horizontal action overflow.

## 19. Server-side summary correctness

Create more records than one page can display.

Example: 25+ invoices with page size 20.

### E13-SUM-P01 — no filters

Expected:
- Total Invoiced = all matching invoices, not page 1 only;
- Collected = all matching authoritative paid amounts;
- Outstanding = all matching authoritative due amounts.

### E13-SUM-P02 — date filter

Manually calculate expected totals from fixture set.

Expected summary exactly matches all records in date range.

### E13-SUM-P03 — customer filter

Expected only selected customer's matching invoices contribute.

### E13-SUM-P04 — payment status filter

Expected filter/list/summary semantics match.

### E13-SUM-P05 — GST/non-GST filter if current UI supports it

Expected correct filtered aggregate.

### E13-SUM-N01 — page change

Move page 1 → page 2.

Expected:
- summary remains the aggregate of the same filter set;
- it must not change merely because pagination changed.

### E13-SUM-N02 — cancelled/reversed records

Expected:
- handling follows existing authoritative financial/reporting semantics;
- E13 must not invent a new rule.

---

# PART H — NUMBERING & DUPLICATE SAFETY

## 20. Invoice number verification

Verify:
- list/detail/PDF show the same invoice number;
- old numbers remain unchanged;
- no new separate numbering implementation is introduced unnecessarily.

## 21. Concurrent creation

If local tooling permits, create multiple sales/invoices near-simultaneously.

Expected:
- no duplicate invoice numbers in the required scope;
- no duplicate stock/ledger/payment side effects;
- failures are transactional/clear rather than silently overwriting.

---

# PART I — SECURITY / AUTHORIZATION QA

## 22. Cross-tenant invoice access

Login as Tenant A and obtain a valid Tenant A invoice ID.
Login as Tenant B and manually request Tenant A:
- invoice detail endpoint;
- PDF endpoint.

Expected:
- denied/not found according to current secure API convention;
- never returns Tenant A data.

## 23. Plant/data-scope access

Where P2C-12/current scope rules restrict staff to specific plants:
- user must only view/download invoices allowed by their server-side scope;
- URL guessing cannot bypass the scope.

## 24. Profile authorization

Forge update calls from roles without settings permission.

Expected:
- backend rejects;
- UI hiding is not considered security.

## 25. ID tampering

Change sale/invoice identifiers in URL/API request.

Expected:
- authorization is re-evaluated server-side for the requested resource.

---

# PART J — LEGACY / REGRESSION QA

## 26. Historical invoice compatibility

Use existing/fixture invoices created before E13 snapshot support.

Expected:
- detail remains renderable;
- PDF remains downloadable where previously supported;
- no migration changes historical monetary values;
- no guessed historical legal/GST identity is fabricated.

Record any legacy fallback behavior separately from the new snapshot path.

## 27. Financial invariants

For representative existing sales capture before/after values:

```text
subtotal
taxableAmount
gstAmount
totalAmount
paidAmount
dueAmount
customer ledger closing balance
inventory quantity/cost effects
cashier/payment totals
```

Expected:
- E13 does not change those values except where an independently approved pre-existing feature already governs a legitimate state transition.

## 28. GST V2 regression

Confirm E13 does NOT change:
- GST rate determination;
- same-state vs inter-state selection;
- HSN selection;
- place-of-supply calculation;
- inclusive/exclusive calculations;
- rounding behavior;
- material resale tax behavior.

Those belong to P2A-E11.

## 29. Subscription billing boundary regression

Verify tenant customer invoice profile changes do not alter BrickOps/JASIQ Labs seller identity in SaaS subscription invoice/receipt logic.

Conversely, subscription billing profile must not unexpectedly overwrite tenant customer-invoice seller identity.

---

# PART K — MOBILE REGRESSION

## 30. Mobile sales/invoice flow

If mobile currently exposes invoice/sale detail/download/share:
- open a new E13 invoice;
- verify important values match backend/web;
- confirm no crash due to newly added API fields;
- confirm backward-compatible parsing for legacy invoice data;
- verify role/plant scoping remains intact.

At minimum run:

```bash
npm run verify
```

Any new API response field must remain additive/backward-compatible unless the authoritative DLD explicitly permits otherwise.

---

# PART L — NEGATIVE / RESILIENCE SCENARIOS

## 31. PDF generation failure

Simulate/force a renderer failure in local development where safe.

Expected:
- user sees clear error;
- no corrupt `.pdf` download;
- invoice/sale remains intact;
- retry can succeed after underlying issue is fixed.

## 32. Backend unavailable

Stop backend and try profile save/PDF action.

Expected:
- clear client error;
- no false success state;
- no duplicate action storm on retry.

## 33. Double click / repeated action

Rapidly click Download/Save where relevant.

Expected:
- no duplicate sale/invoice creation;
- download UX prevents confusing repeated generation if implementation includes loading state.

## 34. Stale frontend data

Open invoice/profile in two tabs and change data in one.

Expected:
- old issued invoice remains immutable;
- profile concurrency behavior follows current app conventions;
- no silent corruption.

---

# PART M — DEFECT FIX → RETEST WORKFLOW

## 35. When any scenario fails

Do not immediately patch the symptom.

### Step 1 — Capture

Record:
- scenario ID;
- tested commit;
- environment;
- tenant/user/plant role context;
- exact steps;
- expected result;
- actual result;
- API response/status;
- relevant backend logs;
- screenshot/PDF evidence if visual;
- DB evidence only when necessary and with no real sensitive data.

### Step 2 — Reproduce

Reproduce at least once from a known state.

Determine whether failure is:
- environment/test-data issue;
- spec misunderstanding;
- frontend defect;
- backend defect;
- migration/schema defect;
- authorization defect;
- rendering/PDF defect;
- existing unrelated baseline defect.

### Step 3 — Root-cause

Trace the authoritative source:

```text
UI → API contract → service → DB/snapshot → renderer
```

For financial/tax mismatch also compare persisted sale/tax snapshot against the DTO/rendered values.

### Step 4 — Fix minimally

Rules:
- preserve P2A-E11 tax logic;
- preserve financial/inventory/payment effects;
- never relax authorization;
- never mutate old financial records to hide a defect;
- avoid unrelated refactors;
- add/extend automated test reproducing the defect when practical.

### Step 5 — Targeted retest

Rerun the failing scenario and the closest automated test file/suite.

### Step 6 — Broader regression

After targeted PASS, rerun at minimum:

Backend:

```bash
npm run lint
npm run test:unit
npm run test:integration
npm run test:e2e
npm run build:compile
```

Frontend:

```bash
npm test
npm run build
```

Mobile when affected/API contract changed:

```bash
npm run verify
```

### Step 7 — Re-run impacted manual matrix

Examples:
- snapshot defect → rerun seller + customer immutability + legacy invoice cases;
- PDF defect → rerun GST/non-GST/paid/partial/long/A4/parity cases;
- aggregate defect → rerun all filters + page-switch cases;
- authorization defect → rerun all tenant/plant/resource-tampering tests.

### Step 8 — Record final evidence

Do not simply change `FAIL` to `PASS`. Record the fix commit and retest evidence.

---

# PART N — FINAL RELEASE GATE

## 36. P2A-E13 may be considered QA PASS only when all applicable items are true

- [ ] clean feature branch tested
- [ ] local backend boots
- [ ] local frontend boots
- [ ] committed DB migrations apply to a fresh QA database
- [ ] backend lint/typecheck passes
- [ ] backend unit tests pass
- [ ] backend integration tests pass
- [ ] backend E2E tests pass
- [ ] backend compile/build passes
- [ ] frontend tests pass
- [ ] frontend production build passes
- [ ] mobile verify passes when applicable
- [ ] authorized Business & Invoice Profile save/read works
- [ ] unauthorized profile mutation is blocked server-side
- [ ] no-logo invoice header is clean
- [ ] new seller snapshot is immutable
- [ ] new customer snapshot is immutable
- [ ] GST intra-state document verified
- [ ] GST inter-state document verified
- [ ] non-GST document verified
- [ ] paid/partial/unpaid verified
- [ ] amount in words verified
- [ ] PDF + Print + web values are consistent
- [ ] A4/long-content behavior verified
- [ ] list summary uses full filtered result set, not current page
- [ ] page change does not alter aggregate scope
- [ ] invoice numbering consistency/concurrency reviewed
- [ ] cross-tenant invoice/PDF access blocked
- [ ] plant/data-scope access remains enforced
- [ ] script/HTML injection does not execute
- [ ] legacy invoices remain renderable
- [ ] historical monetary values remain unchanged
- [ ] GST V2 behavior remains unchanged
- [ ] ledger/inventory/payment effects remain unchanged
- [ ] subscription billing identity boundary not broken
- [ ] no `.github/workflows`/CI modifications introduced
- [ ] every discovered P0/P1 defect is fixed and retested
- [ ] QA report contains actual command results and evidence

If any release-critical item fails, status is **NOT READY** until fixed and retested.