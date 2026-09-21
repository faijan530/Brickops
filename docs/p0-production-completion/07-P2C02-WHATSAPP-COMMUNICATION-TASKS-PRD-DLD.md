# P2C-02 WhatsApp Sharing & Customer Communication — Small-Task PRD + DLD

Execution branch: `integration/p0-production-ready`
Historical implementation source: `feature/p2c-02-whatsapp-sharing`, consolidated only through INT-07/08
Core native sharing does not wait for provider-sent WhatsApp. Customer-statement sharing must consume the unified server PDF after CS07.

## W00 — Post-Consolidation Communication Baseline Audit
Inspect P2C-02 code after INT-07/08 on the integration branch. Verify backend communication/receipt services, Web share components, Mobile share components and tests are present and compatible with the unified statement implementation. Record PRESENT / PARTIAL / MISSING for W01–W07. Do not re-merge or continue the historical branch.

## W01 — Share Composition Authority
Certify communication service/DTOs generate only presentation text and references; they never recalculate sale/payment/ledger values. Server validates customer/sale/payment ownership and permission. Message templates are version-controlled, localized/fallback-safe and bounded. No arbitrary-send endpoint.

## W02 — Invoice Sharing
Web + Mobile Sale detail share current authoritative invoice PDF/data. Native share works without WhatsApp provider. Missing customer phone does not block generic share. Never claim delivered/read. Cancelled invoice follows current invoice historical-state policy.

## W03 — Customer Statement Sharing
Depend on CS07 merge. Customer account Share Statement uses the unified PDF endpoint and optional date range. No duplicate statement/PDF renderer. Web fallback downloads/opens safe document; mobile shares local temp PDF. Security follows statement permission.

## W04 — Payment Receipt + Outstanding Reminder
Receipt derives from real payment and current remaining balance. Reminder preview uses current customer summary; advance/zero due cannot produce false debt reminder. User sees editable message before native share. Reversed payment generates current truthful receipt/share state.

## W05 — Optional Order/Challan Integration Boundary
If P2B-04/P2B-01 are absent, mark order/challan sharing NOT_REQUIRED for this release and do not recreate those domains. If present, share their owning document DTOs only. This task must not block core P2C-02.

## W06 — Native Share / Privacy / Analytics Hardening
Normalize phone only for safe prefilling; allow manual contact choice; signed/authorized links where Web needs a link; no predictable public private-document URL; product analytics records only event type/pseudonymous IDs, not names/mobile/amount/document content. Provider outage cannot affect native sharing.

## W07 — Final Certification
E2E: credit sale → share invoice → customer statement → reminder → payment → receipt → new statement. Cross-tenant/plant/permission negatives, Unicode names, repeated share has zero financial effect. Web/mobile build/tests. remain on the integration branch for final combined certification.
