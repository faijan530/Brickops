# P2C-07 Minimum Contextual-Help Prerequisite for P2C-10 — Small Tasks

> **OUT OF CURRENT P0 SCOPE — 2026-09-19**  
> Historical planning reference only. Do not execute or count these tasks for `integration/p0-production-ready`. Current authority is `01-P0-MASTER-TRACKER.md` + `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`.


P2C-07 is P1 overall, but P2C-10 P0 requires a curated user-facing help/knowledge layer. Implement only the minimum reusable prerequisite here; full P2C-07 enrichment may continue later.

Execution branch: `integration/p0-production-ready`

## H07-00 — Help Registry Foundation
Version-controlled structured HelpTopic registry: code/surface/title/steps/locales/version gating/media allow-list. No CMS. No internal PRD/DLD exposure.

## H07-01 — Core Support Topics
Add concise reviewed help for login/onboarding, purchase, production, inventory, sale/invoice, customer payment/outstanding, vendor payment, labour, expense/cashier, reports, subscription/billing. No customer/business data embedded.

## H07-02 — Web/Mobile Contextual Reader
Reusable modal/sheet/page that opens without losing unsaved form state; language fallback to English; text works offline where bundled; missing topic graceful.

## H07-03 — Safe Support Knowledge Export/Interface
Expose an internal typed lookup usable by P2C-10 Support AI: get topic by code/version/locale. No arbitrary HTML/scripts; approved media domains only; no raw Confluence implementation content.

## H07-04 — Certification
Offline text, locale fallback, version gating, no form loss, no business data in analytics/content. Mark minimum prerequisite DONE; full P2C-07 P1 scope can remain separately planned.
