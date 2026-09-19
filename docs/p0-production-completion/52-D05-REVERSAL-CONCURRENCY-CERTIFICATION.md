# D05 — Production Reversal Conflict / Concurrency Certification

Status: **DONE — conflict/concurrency/exactly-once hardening included in D04 engine; focused race coverage committed**  
Branch: `integration/p0-production-ready`  
Date: 2026-09-19

## Safe provenance policy

Current FinishedGoodsStock is aggregate Plant + Brick stock and has no batch/lot provenance.

BrickOps therefore must not guess whether a later sale/damage used a specific Production batch.

Safe rule:
- after the original Production posting, any downstream consuming movement for the same Plant + Brick blocks that Production reversal.

This is conservative and prevents stock corruption.

## Explicit conflict

Code:
`PRODUCTION_REVERSAL_STOCK_CONFLICT`

Detected for later:
- SALE_OUT;
- DAMAGE_OUT;
- decrement FinishedGoodsAdjustment;
- another Production reversal;
- unknown consuming adjustment semantics.

Sale-cancellation restoration is not treated as consumption.

The response includes a user-safe explanation of the conflicting movement type.

## Concurrency

The reversal transaction uses:
- Production-specific advisory transaction lock;
- Production row lock;
- FinishedGoodsStock row lock;
- conditional stock decrement.

This serializes:
- two reversal requests;
- sale vs reversal on the same stock row;
- damage/adjustment vs reversal through existing FinishedGoodsStock mutations.

## Exactly once

- same reversal key can replay safely;
- one compensating material set;
- one material-value reversal set;
- one finished-goods reversal ledger;
- status transition only once.

## Failure atomicity

If exact historical valuation source is missing or another transaction-stage failure occurs:
- material quantity restore rolls back;
- finished stock decrement rolls back;
- reversal ledgers roll back;
- Production remains POSTED.

## Focused integration coverage

The D04/D05 suite covers real domain operations:
- Sale followed by reversal → conflict;
- Damage followed by reversal → conflict;
- decrement Adjustment followed by reversal → conflict;
- two concurrent same-key reversals → one compensating set;
- full-stock Sale vs Production reversal race → one valid winner, never both;
- FinishedGoodsStock never negative;
- forced valuation failure → full transaction rollback.

Commits:
- `15b06051` — D04/D05 integration suite.
- `160efb69` — suite registration.

## Execution

No CI/GitHub workflow change.
Tests are committed/registered, not claimed as executed here.
Manual/static concurrency and integrity review: **PASS**.

**D05 DONE.**
