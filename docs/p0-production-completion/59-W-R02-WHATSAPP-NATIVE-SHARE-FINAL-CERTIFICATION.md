# W-R02 — Final WhatsApp / Native Share Certification

Status: **DONE — final backend/Web/Mobile share-flow review PASS at approved manual/static P0 level; focused lifecycle and Web runtime coverage committed/registered; executable combined regression remains REL02**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Scope certified

W-R02 certifies the existing provider-independent BrickOps customer communication flow for:

- invoice PDF sharing;
- customer statement PDF sharing;
- outstanding reminder preview/share;
- customer payment receipt PDF sharing;
- Web native share where available;
- Web PDF-download + WhatsApp fallback;
- Mobile native PDF share;
- Mobile WhatsApp deep-link;
- Mobile system-share fallback if WhatsApp/deep-link opening fails;
- editable customer-facing message;
- missing/invalid phone fallback;
- zero-due reminder suppression;
- advance-balance statement sharing;
- reversed payment receipt sharing;
- cancelled invoice sharing;
- truthful share-intent audit;
- privacy-safe analytics payload;
- zero financial/stock mutation caused by sharing.

This task does **not** add Meta WhatsApp Business API.

## Real certified business flow

Focused backend integration covers:

```text
credit sale
→ generate/read invoice PDF
→ record invoice share intent
→ generate/read statement PDF
→ record statement share intent
→ prepare/share outstanding reminder
→ receive customer payment
→ read payment receipt/PDF
→ record receipt share intent
→ share updated statement
→ reverse payment
→ share reversed receipt
→ cancel sale
→ share historical cancelled invoice
→ add pure customer advance
→ verify zero-due reminder is blocked
→ share advance-balance statement
```

New suite:

`backend/tests/integration/customer-communication-final.wr02.integration.test.ts`

Registered in:

`backend/tests/integration/index.test.ts`

Commits:
- `4d498c0a` — final W-R02 lifecycle.
- `80e43bfa` — register lifecycle suite.

## Missing / invalid phone

Backend reminder preview returns:
- customer mobile when present;
- normalized WhatsApp number only for valid Indian 10-digit mobiles;
- `whatsappMobile: null` for missing/invalid numbers.

The lifecycle covers:
- customer with no phone;
- legacy invalid phone value.

Web/Mobile client policy:
- valid number → `wa.me/91XXXXXXXXXX?text=...`;
- missing/invalid number → generic `wa.me/?text=...`.

No customer is blocked from generic manual WhatsApp/system sharing solely because a valid saved phone is absent.

## Zero due / advance balance

Outstanding reminder is intentionally rejected when:

`CustomerAccountSummary.currentOutstanding <= 0`.

Response:
- HTTP 409;
- `CUSTOMER_NO_OUTSTANDING`.

This remains true even when the customer has available advance.

A customer with:
- current outstanding = 0;
- available advance > 0

can still share the full customer statement.

This prevents sending misleading payment reminders to advance-balance customers.

## Reversed payment

Authoritative receipt source exposes:
`payment.status = REVERSED`.

Receipt document/message behavior already certified:
- does not say reversed money was newly received;
- explicitly labels reversed payment;
- shows current authoritative outstanding;
- remains shareable as historical payment evidence.

W-R02 lifecycle verifies:
- active receipt share;
- payment reversal;
- reversed receipt read/share;
- no financial mutation caused by the share operation itself.

## Cancelled invoice

Cancelled invoice remains immutable historical evidence.

Invoice UI/PDF behavior:
- cancelled/void status is explicit;
- original invoice values are retained;
- share flow remains available;
- customer-facing message marks it as cancelled/historical.

W-R02 lifecycle verifies source read/share after cancellation.

Existing invoice PDF unit coverage verifies:
- `CANCELLED / VOID`;
- historical-document wording;
- original invoice reference retained.

## Web share behavior

Web `sharePdfOnWeb()` behavior:

### Native Web Share supported
Uses:
- title;
- edited customer message;
- PDF file.

Returns:
`Share opened.`

### User cancels native share
Returns:
- `started: false`;
- `Share cancelled.`

The caller therefore does **not** record a share-started audit for a user cancellation.

### Native file share unavailable/fails
Fallback:
1. download the PDF;
2. sanitize filename;
3. open WhatsApp deep-link with the edited message;
4. use generic WhatsApp URL when saved phone is absent/invalid.

New Web runtime coverage:
- native share success;
- edited message reaches native share;
- AbortError/user cancellation;
- native-share failure;
- PDF download fallback;
- sanitized filename;
- generic WhatsApp fallback;
- edited message encoded into WhatsApp target.

Commits:
- `49424af5`;
- `111664c2`.

## Mobile share behavior

Mobile has one reusable `MobileShareComposer`.

The user can:
- review/edit message;
- choose **WhatsApp message**;
- choose **Share PDF**.

### Native PDF
`shareAuthenticatedPdf()`:
- downloads authenticated backend PDF;
- honors server filename when available;
- opens Expo native file share;
- never renders a separate client-side PDF.

### WhatsApp
`openWhatsAppMessage()`:
- opens `wa.me` with the edited message;
- uses generic `wa.me` when no valid phone exists;
- if deep-link open fails, falls back to React Native system `Share.share()`.

The composer explicitly tells the user that:
- native PDF sharing and WhatsApp text are separate actions;
- BrickOps does not claim delivery status.

## Editable message

Web:
- `ShareComposer` uses an editable textarea;
- final edited value is passed to `sharePdfOnWeb()`;
- native Web Share receives it as `text`;
- fallback WhatsApp receives the same edited value.

Mobile:
- `MobileShareComposer` uses editable `TextInput`;
- final edited value is passed to WhatsApp/system message sharing.

For Mobile PDF share, the PDF file action is intentionally separate from the message action because Expo native file sharing does not provide a reliable cross-platform text+attachment contract.

## Truthful delivery semantics

Backend always records only:

`deliveryStatus: UNKNOWN_NATIVE_SHARE`

after source authorization succeeds.

Audit action:
`SHARE_INITIATED`.

It does **not** record:
- DELIVERED;
- READ;
- SENT;
- WhatsApp accepted;
- recipient opened.

Client success strings are limited to:
- Share opened;
- WhatsApp message opened;
- PDF downloaded and WhatsApp message opened.

These describe local UI/device initiation only.

## Privacy-safe audit / analytics

Share audit `newValue` contains only:

```json
{ "eventName": "<type>_share_started" }
```

It does not persist:
- edited customer message;
- phone number;
- customer name;
- invoice/receipt amount;
- outstanding amount;
- WhatsApp URL;
- PDF bytes.

W-R02 lifecycle asserts the audit payload contains only `eventName`.

## Zero financial / stock side effects

The lifecycle snapshots and compares authoritative state around every share phase:

- CustomerLedger count;
- Sale count;
- CustomerPayment count;
- CustomerAccountSummary.currentOutstanding;
- CustomerAccountSummary.availableAdvance;
- CustomerAccountSummary.totalSales;
- CustomerAccountSummary.totalReceived;
- FinishedGoodsStock.availableQuantity.

Share/PDF actions are verified not to alter these values.

Only audit/document-generation records may be added.

## Source security inherited from W-R01

All W-R01 protections remain active:

- Statement/Reminder → central CustomerStatement authority;
- Invoice → canonical operational Plant scope;
- Receipt → canonical referenced-Plant scope;
- non-Owner unallocated receipt fails closed;
- zero-membership non-Owner has zero invoice visibility;
- all share intents are authorized before audit;
- customer PDFs share one safe Type1 text path.

## Unsupported source domains

ORDER and CHALLAN remain rejected with:

`COMMUNICATION_SOURCE_UNAVAILABLE`.

W-R02 lifecycle explicitly verifies both.

They do not block this P0 release because those source domains are outside approved scope.

## Existing client-surface wiring confirmed

Web:
- Customer Detail: Statement, Reminder, Payment Receipt;
- Sale Detail: Invoice;
- editable ShareComposer;
- PDF/native/WhatsApp fallback.

Mobile:
- Customer Detail: Statement, Reminder, Payment Receipt;
- Customer Statement: direct Statement sharing;
- Sale Detail: Invoice;
- editable MobileShareComposer;
- native PDF + WhatsApp/system fallback.

No implemented share helper remains orphaned from all user surfaces.

## Execution statement

Per BrickOps execution rules:
- no CI;
- no GitHub Actions/workflow changes;
- focused automated suites are committed/registered but are **not claimed as executed** in this GitHub-only work session.

Manual/static review of backend lifecycle, Web runtime fallback, Mobile wiring, audit semantics, source authorization and no-mutation behavior: **PASS**.

## Result

**W-R02 DONE.**

**WhatsApp / Customer Communication P0 workstream is complete: W-R01 + W-R02 DONE.**

Next:
**REL00 — Scope / Evidence Closure**.
