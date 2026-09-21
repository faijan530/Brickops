# BrickOps P0 Tracker Cleanup — Release/Phase-2 Re-Audit

Status: **DONE — AUTHORITATIVE SCOPE CORRECTION**  
Working branch: `integration/p0-production-ready`  
Release baseline audited: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`  
Audit date: 2026-09-19

## Purpose

Correct the P0 tracker back to the scope actually intended for this production-readiness branch and remove later scope creep.

## Approved scope boundary

The original P0 program was:

1. **P2A-05 Notifications & Alerts**
2. **P2B-05A Auth / Tenant / Plant / Onboarding**
3. **P2B-05D Production Operations**

Concrete production items explicitly added to this same integration effort:

4. **Unified Customer Statement / PDF**
5. **P2C-02 WhatsApp / Customer Communication**
6. **Final combined release certification**

No other P2C product-growth/support module belongs to this effort.

## Explicitly OUT OF SCOPE for this tracker

The following were later additions and must not be treated as required work for this branch:

- P2C-01 Curing & Ready-to-Sell Stock;
- P2C-03 Referral Rewards;
- Promotions / Subscription Credits;
- P2C-04 Acquisition Attribution / Campaign / Partner Codes;
- P2C-05 Trial Activation / Adoption Tracking;
- P2C-07 Contextual Help;
- P2C-10 Customer Support / Assisted Service.

They may exist as historical planning documents, but they are **not blockers for P0 production readiness in this integration branch**.

## Already delivered in release/phase-2 — do not reimplement

### P2C-11

Already delivered:
- plan entitlements;
- usage metering;
- tenant analytics.

Only final regression evidence is needed.

### P2C-12 / P2C-12.2

Already delivered:
- multi-plant responsibility;
- owner monitoring;
- multi-plant creation/management.

Only final regression evidence is needed unless a concrete defect is discovered.

### Existing onboarding core

`release/phase-2` already contains:
- persisted `OnboardingStatus`;
- `GET /onboarding/status`;
- first-plant onboarding;
- default-master completion;
- Web status-driven resume/routing;
- Mobile status-driven resume/routing.

Therefore the old A06 proposal to create another onboarding progression model is **NOT_REQUIRED**. A07 must certify the existing onboarding behavior instead of rebuilding it.

### Existing Customer Statement baseline

`release/phase-2` already contains:
- customer statement service;
- server PDF endpoint/renderer;
- Web statement surface;
- Mobile authenticated server-PDF download/share.

Do not rebuild the baseline. Only the known production document/security gaps remain.

### Existing invoice/native share baseline

`release/phase-2` already contains:
- invoice PDF;
- Web invoice download;
- Mobile authenticated invoice PDF sharing.

Do not rebuild these.

## Completed on integration branch

### Notifications

N00-N07 are complete. N07 has final certification evidence.

### Auth/Tenant/Plant

A01-A04 are complete with evidence documents 39-42.

A05 implementation is substantially present and is now verification-only until focused security/regression evidence closes it.

### Unified Customer Statement

Integration already contains:
- authoritative `getStatementExport()`;
- itemized sale lines;
- quantity/rate/amount;
- transport/GST/invoice references;
- bounded full-ledger export;
- multi-page PDF;
- shared server PDF for Web/Mobile.

Only residual security/document/parity certification remains.

### P2C-02 WhatsApp / Customer Communication

Integration already contains:
- communication backend;
- outstanding reminder preview;
- payment receipt JSON/PDF;
- Web share composer;
- Mobile share composer;
- invoice/statement/reminder/receipt flows;
- WhatsApp deep link and generic native-share fallback;
- truthful non-delivery-status semantics;
- non-financial share audit.

Only residual source-security/document alignment and final certification remain.

## Result

The authoritative active scope is now only:

- A05, A07;
- D00-D08;
- CS-R01, CS-R02;
- W-R01, W-R02;
- REL00-REL03.

Notifications are complete and remain part of final regression only.

Detailed active scope:
`44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`

Any older task catalogue containing curing, referral, promotion, adoption, acquisition, contextual help, or customer support is historical only and must not be executed for this P0 branch.
