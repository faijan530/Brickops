# INT-08 — P2C-02 Customer Communication Semantic Integration Audit

Status: **DONE**  
Verification mode: manual BrickOps architect + backend/Web/Mobile developer + QA review. No CI/GitHub workflow used.

## Reviewed

- P2C-02 parent PRD/DLD;
- Customer Communication controller/routes/service/validators;
- payment receipt service/PDF/authorization;
- unified Customer Statement/PDF reuse;
- Invoice source reuse;
- Web ShareComposer, invoice/customer share flows and fallback behavior;
- Mobile ShareComposer, invoice/customer/statement/receipt flows;
- native-share audit semantics;
- missing-mobile behavior;
- zero/advance due behavior;
- reversed payment/cancelled invoice behavior;
- customer-facing branding;
- filenames/control-character/document rendering safety.

## Financial truth / side-effect result

**PASS.**

The communication layer does not create or recalculate Sale, CustomerPayment, CustomerLedger, SalesLedger, CashierLedger, stock or invoice financial truth.

Authoritative values come from:
- InvoiceService/current invoice PDF;
- unified Customer Statement/PDF;
- CustomerPayment + current CustomerAccountSummary for receipt/current balance;
- current CustomerAccountSummary for reminder preview.

The only server write from native sharing is a non-financial `SHARE_INITIATED` AuditLog event containing the event type and internal entity reference. No customer message, mobile, amount or document body is stored as product analytics.

## Defects found and fixed

### 1. Historical receipt could imply a historical post-payment balance

The new receipt endpoint uses the **current** customer account summary. Calling it “Remaining outstanding” could be mistaken for the balance immediately after an older payment.

Fixes:
- receipt API contract now exposes `currentOutstanding`;
- PDF says `Current outstanding`;
- Web/Mobile share templates say `Current outstanding`;
- focused active/reversed receipt tests updated.

Relevant commits include:
`1295a6b9`, `4a9ac5f8`, `0271ea7b`, `a00b0f4a`, `0fa0f503`, `325281f2`, `f4f4a5fe`, `00fae919`, `8671a84c`, `821b9cce`, `7c0e4cdf`, `ff720176`.

### 2. Web Share API filename was not sanitized before constructing File

Fallback download sanitized the filename, but the browser Web Share `File` used the raw customer/invoice-derived filename.

Fix:
- common `safeShareFileName`;
- same sanitized filename used for Web Share and download;
- empty/long/unsafe filename coverage added.

Commits:
`f1f724c3`, `55dbf07b`.

### 3. Payment receipt PDF raw text hardening

The initial receipt PDF renderer inserted customer/business/note strings into PDF text commands with only parenthesis/backslash escaping and without wrapping.

Fix:
- control characters normalized;
- whitespace bounded;
- PDF string escaping retained;
- long receipt text wraps without silently dropping trailing chunks;
- malicious/control-character focused coverage added.

Commits:
`d4024414`, `eaeff92e`, `ca9b77eb`.

### 4. Customer-facing platform branding leak

Cancelled invoice customer message/fallback Mobile title used BrickOps wording.

Fix:
- customer-facing cancelled share now says only that the sale has been cancelled;
- generic fallback title is `Invoice`;
- plant/business identity remains the visible sender identity.

Commits:
`1caec997`, `2d67cdbd`.

### 5. Web zero-due reminder UX

Backend correctly rejected zero/advance-only reminders, and Mobile disabled the action, but Web still let the user click it.

Fix:
- Web Send Reminder disabled when current outstanding <= 0;
- backend remains authoritative.

Commit:
`0154c279`.

## Native share truthfulness

**PASS.**

The product only claims:
- `Share opened`;
- `WhatsApp message opened`;
- backend `deliveryStatus: UNKNOWN_NATIVE_SHARE`.

It never claims delivered/read for native shares.

Web:
- Web Share API sends PDF + editable message where supported;
- fallback downloads PDF and opens WhatsApp text, explicitly telling the user to attach the downloaded PDF.

Mobile:
- Expo file sharing and WhatsApp text are separate OS/device actions;
- MobileShareComposer explicitly explains that separation;
- both remain provider-independent.

## Missing mobile number

**PASS.**

A valid 10-digit Indian saved number is normalized only for optional WhatsApp prefill. Invalid/missing number falls back to generic share/WhatsApp selection and does not alter saved customer data.

## Reversal/cancellation truth

**PASS.**

- reversed payment receipt says REVERSED and never says newly received;
- current outstanding/advance are current account truth;
- cancelled invoice share is explicitly historical/cancelled;
- source financial records remain untouched by sharing.

## Existing source-module security gaps carried forward

These are **not introduced by P2C-02**, but production completion must close them centrally:

1. Customer Statement source currently authorizes by tenant + role and does not yet use the newer shared operational plant-scope helper.
2. InvoiceService still contains the older membership-based “no memberships = all plants” assumption in parts of its read path.
3. Some tenant-wide/unallocated customer financial records have no single plant reference, so a clear authority policy is required rather than inventing plant ownership in P2C-02.

P2C-02 intentionally does not create a second authorization model. CS03/current source-module security hardening must become the single authority so view/download/share always agree.

## Unicode document rendering limitation carried forward

Customer-facing message text supports Unicode. However existing Invoice, Statement and the new receipt PDFs use basic Type1/Helvetica-style handcrafted PDF text and are not a reliable Devanagari/Marathi/Hindi embedded-font renderer.

This is a shared document-rendering limitation and must be closed in the document/PDF certification tasks (CS02/CS07 and W07) rather than creating a special communication-only renderer.

## Provider boundary

P2C-02 native sharing requires no paid WhatsApp provider.

Automated/provider-sent WhatsApp remains optional and must reuse the P2A-05 outbox/delivery/provider boundary. P2C-02 adds no arbitrary provider-send endpoint.

## Result

**PASS for semantic integration baseline.**

Remaining work is intentionally represented by W00-W07 and shared CS/N tasks after INT-13.
