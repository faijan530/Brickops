# Release/Phase-2 → Active P0 Tracker Reconciliation

> **SUPERSEDED SCOPE NOTICE — 2026-09-19**  
> This document is historical reconciliation evidence only. Its statements that Curing, Referral/Promotion, Adoption, Acquisition, Contextual Help and Customer Support are active P0 tracks are no longer authoritative.  
> Current scope authority: `01-P0-MASTER-TRACKER.md`, `43-RELEASE-PHASE2-P0-TRACKER-REAUDIT.md`, and `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`.


Status: **AUTHORITATIVE TRACKER CLEANUP EVIDENCE**  
Branch: `integration/p0-production-ready`  
Release baseline checked: `release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`

## Purpose

Ensure the active development tracker contains only real remaining work.

Rule:

> If a capability is already delivered in `release/phase-2`, it must not remain as a development task. Keep only regression evidence.

## Git comparison

At reconciliation:

```text
release/phase-2 → integration/p0-production-ready
status: ahead
integration ahead: 371 commits
integration behind: 0
merge/base release SHA:
fe468f426923d04e36dcaf486efc9f0fb286fdad
```

## Removed from active development tracking

### Stage-A consolidation INT-00…INT-13

All complete.  
These are history/evidence, not development.

Evidence remains in docs 18–28.

### Notifications N00…N06

Already implemented/completed on the integration branch.

Only N07 final certification remains active.

### A00 baseline audit

Completed source/static reconciliation only.

A01–A07 remain the actual completion work.

### P2C-11

Already contained in `release/phase-2`.

Do not rebuild:
- plan entitlements;
- usage metering;
- tenant analytics.

Only final regression evidence remains.

### P2C-12 / P2C-12.2

Already contained in `release/phase-2`.

Do not rebuild:
- multi-plant responsibility;
- owner monitoring;
- multi-plant creation/management.

Only final regression evidence remains unless a concrete defect is found.

## Active tasks confirmed NOT already delivered in release/phase-2

Direct release schema/source audit:

| Capability | release/phase-2 |
|---|---|
| Machine model | ABSENT |
| Shift model | ABSENT |
| Referral domain | ABSENT |
| SubscriptionCredit | ABSENT |
| TenantAdoption | ABSENT |
| TenantAcquisition | ABSENT |
| GrowthPartner | ABSENT |
| SupportRequest | ABSENT |
| HelpTopic | ABSENT |
| NotificationOutbox | ABSENT |
| NotificationDelivery | ABSENT |
| Auth session-management service | ABSENT |
| Customer communication service | ABSENT |
| Notifications service | ABSENT |
| Support service | ABSENT |
| Help service | ABSENT |

Therefore the following remain legitimate active development/completion tracks:
- N07;
- A01–A07;
- D00–D08;
- C01;
- W00–W07;
- R03;
- AD05;
- AC04;
- H07;
- SUP10.

## Customer Statement special case

`release/phase-2` already has:
- customer-statement service;
- customer-statement PDF renderer.

But the integration branch contains substantial newer unified statement implementation:
- richer authoritative export dataset;
- itemized purchases;
- transport/financial detail;
- production PDF changes;
- Web/Mobile parity work.

Therefore Customer Statement must **not** be removed from the active tracker.

Its active task starts with **CS00 reconcile current integrated implementation**.

Do not rebuild the statement from scratch.

## A01 tracker correction

The integration branch already contains:
- `GET /api/v1/auth/sessions`;
- `POST /api/v1/auth/sessions/:id/revoke`;
- `POST /api/v1/auth/sessions/revoke-others`;
- ownership-scoped SessionService.

This code is **not** in release/phase-2.

Therefore:
- A01 remains active;
- status is **VERIFYING**, not BLOCKED;
- next work is focused BOLA/idempotency/current-session/logout/password-reset regression evidence, not reimplementation.

## Tracker authority after reconciliation

The authoritative development tracker is:

`docs/p0-production-completion/01-P0-MASTER-TRACKER.md`

It now contains **remaining development only**.

Completed work remains in evidence documents and must not be reintroduced as development tasks.

## Development rule for future agents

Before starting any tracker task:

1. read the active tracker;
2. inspect current integration implementation;
3. compare against release baseline only when deciding whether something is already delivered;
4. never rebuild PRESENT functionality;
5. implement only the smallest missing gap;
6. verify;
7. commit immediately;
8. update evidence/tracker;
9. move to the next allowed task.

No CI. No GitHub workflow changes.
