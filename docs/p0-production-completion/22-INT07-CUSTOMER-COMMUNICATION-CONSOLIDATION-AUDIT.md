# INT-07 — P2C-02 Customer Communication Controlled Consolidation Audit

Status: **DONE**  
Verification mode: manual BrickOps architect + Web/Mobile developer + QA review. No CI/GitHub workflow used.

## Historical source

`feature/p2c-02-whatsapp-sharing@bb052f08d96c2461bde502ad725d635f33350bd5`

PR #47 was opened only to expose the stale branch conflict/diff set. It was closed unmerged after every changed file was accounted for.

## Consolidated backend

- read-only `customer-communications` module;
- outstanding reminder preview;
- native share-start audit event;
- payment receipt JSON endpoint;
- payment receipt PDF endpoint;
- scoped receipt authorization using current `resolveOperationalPlantScope`;
- existing InvoiceService remains source of invoice truth;
- unified Customer Statement/PDF endpoint remains source of statement truth;
- Order/Challan return `COMMUNICATION_SOURCE_UNAVAILABLE` until their source modules exist.

Communication code does not create/update Sale, Payment, CustomerLedger, SalesLedger, CashierLedger, stock or invoice financial truth.

## Consolidated Web

- reusable communication API;
- editable ShareComposer;
- invoice Share action on current Sale Detail;
- statement share and outstanding reminder on Customer Detail;
- recent-payment receipt sharing;
- Web Share API where available;
- safe fallback: PDF download + WhatsApp text link;
- native-share wording never claims delivery/read status.

## Consolidated Mobile

- reusable MobileShareComposer;
- authenticated PDF sharing;
- WhatsApp deep-link with generic native-share fallback;
- current GST-aware Sale Detail preserved;
- Share Invoice;
- Share Statement;
- Send Reminder;
- Share Receipt;
- existing Receive/Reverse/Edit/Cancel flows preserved.

## Existing authority intentionally preserved

- current unified Customer Statement/PDF implementation;
- current Sale/GST/invoice snapshots;
- current customer payment/reversal accounting;
- current stock/ledger behavior;
- current Offline/GST mobile flows.

No stale service/screen was wholesale copied over a newer current implementation except Web Customer Detail, whose pre-share target was verified to match the historical branch baseline.

## Security note carried to INT-08 / CS03

The current Customer Statement source endpoint is tenant-role scoped and does not yet apply the newer shared operational plant-scope helper. P2C-02 statement/reminder sharing intentionally aligns with the current source contract rather than introducing a second, different authorization rule.

The current InvoiceService also contains an older membership-based all-plant assumption.

These are existing source-module authorization gaps. They must be hardened centrally so viewing/downloading/sharing inherit one authority; communication must not create independent plant-security logic.

## Result

**PASS for controlled consolidation.**

All further P2C-02 semantic fixes occur only on `integration/p0-production-ready`.
