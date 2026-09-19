# BrickOps P0 Tracker Cleanup — Release/Phase-2 Re-Audit

Status: **DONE — AUTHORITATIVE CLEANUP EVIDENCE**  
Working branch: `integration/p0-production-ready`  
Release baseline audited: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`  
Audit date: 2026-09-19

## Purpose

Re-audit the P0 tracker against the real `release/phase-2` implementation and the current integration branch so active tracking contains only work that still needs to be done.

This supersedes the task-count assumptions in the earlier tracker reconciliation where later implementation/consolidation progress was still represented as pending.

## Rules used

1. If the capability already exists in `release/phase-2`, do not track reimplementation.
2. If integration already contains the requested implementation, track only concrete hardening/certification gaps.
3. Pure baseline/gate tasks are not counted as development tasks.
4. Optional slices are excluded from mandatory P0 unless explicitly approved.
5. Historical evidence is retained; it is not executable scope.
6. Any concrete regression discovered later may reopen the smallest affected task only.

## Release/Phase-2 capabilities confirmed already present

### Canonical onboarding

`release/phase-2` already contains:

- `OnboardingStatus` persisted server-side;
- `GET /onboarding/status`;
- first-plant onboarding;
- default-master completion;
- Web resume/routing from backend-backed onboarding state;
- Mobile `onboardingApi.status()` and status-driven destination routing.

Therefore the old A06 proposal to build another onboarding progression/state model is **NOT_REQUIRED**.

Final auth/onboarding regression remains part of A07.

### P2C-11

Already delivered in release/phase-2:

- plan entitlements;
- usage metering;
- tenant analytics.

No P2C-11 development task remains.

### P2C-12 / P2C-12.2

Already delivered in release/phase-2:

- multi-plant creation/management;
- multi-plant responsibility;
- owner monitoring/plant scope.

No P2C-12 development task remains unless a concrete regression is found.

### Customer statement baseline

`release/phase-2` already contains:

- customer statement service;
- server PDF route/renderer;
- Web customer statement surface;
- Mobile statement screen;
- Mobile authenticated PDF download/share using the server endpoint.

The release implementation is not sufficient for the final requested production document: it has pagination/document limitations and does not provide the final itemized export contract. Therefore the *baseline* is not a development task; only current integration hardening/certification remains.

### Invoice/native share baseline

`release/phase-2` already contains:

- invoice PDF;
- Web invoice PDF download;
- Mobile authenticated invoice PDF download/share.

Do not rebuild these as P2C-02 work.

## Integration work confirmed already implemented

### Notifications

N00-N07 are complete. N07 has final certification evidence.

### Auth/Tenant/Plant

A01-A04 are complete with evidence documents 39-42.

A05 implementation is substantially present in small commits, including:

- canonical session active-plant context;
- active-plant validation/reconciliation;
- invalidation on plant inactivation;
- Web explicit reselection;
- inactive-plant exclusion;
- Web auth/context hydration;
- Mobile canonical session plant API and refresh synchronization.

A05 remains **VERIFYING** until focused security/regression evidence is recorded.

### Unified Customer Statement

Current integration already contains:

- `getStatementExport()` as PDF data authority;
- itemized sale lines with quantity/rate/amount;
- transport/GST/invoice references;
- bounded full-ledger export rather than UI pagination;
- multi-page PDF layout;
- shared server PDF consumed by Web and Mobile.

Existing INT-04 evidence records the remaining concrete gaps. Therefore CS00-CS07 must not be executed as eight new feature tasks.

### P2C-02 Customer Communication

Current integration already contains:

- customer communication backend;
- reminder preview;
- payment receipt JSON/PDF;
- editable Web share composer;
- Web invoice/statement/reminder/receipt share flows;
- Mobile share composer;
- Mobile invoice/statement/receipt sharing;
- WhatsApp deep-link + generic native share fallback;
- non-financial share audit;
- truthful native-share status semantics.

INT-07/INT-08 already audited and fixed several defects.

Therefore W00-W06 must not be treated as new implementation tasks. Order/Challan sharing is **NOT_REQUIRED** while those source domains are absent.

## Confirmed genuinely absent from release and integration

Schema/tree/source inspection confirms no implementation for:

- Machine master;
- structured Shift master;
- curing lots/curing workflow;
- referral domain;
- promotion domain;
- subscription-credit ledger;
- tenant adoption projection;
- acquisition attribution;
- growth partner domain;
- contextual HelpTopic/help registry;
- SupportRequest/SupportMessage support domain.

These remain genuine P0 work where the P0 program requires them.

## Optional slices removed from mandatory count

The following are not mandatory P0 unless explicitly approved later:

- AC04-06 Partner Reward Status / commission slice;
- SUP10-09 assisted screen-sharing integration.

They remain product options, not blockers for the mandatory P0 completion tracker.

## Pure gate tasks removed from mandatory count

These are instructions/prerequisite checks, not implementation work:

- C01-00;
- R03-00;
- AD05-00;
- AC04-00;
- SUP10-00.

Their dependency conditions are embedded in the remaining tasks.

## Result

The authoritative active scope is now defined only in:

- `01-P0-MASTER-TRACKER.md`
- `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`

Old task catalogues remain historical/reference material only. A future agent must not execute an old task ID unless that ID is explicitly listed as active in the current master tracker/detail file.
