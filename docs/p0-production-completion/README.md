# BrickOps P0 Production-Ready Program

**Authoritative working branch:** `integration/p0-production-ready`  
**Base/integration target:** `release/phase-2`  
**Master:** intentionally out of scope for this program until Phase-2/P0 is certified.

## Purpose

This directory is the single execution authority for consolidating all already-developed P0 work, completing every remaining P0 requirement, and certifying one production-ready branch before merging back to `release/phase-2`.

## Required execution order

1. Read `16-LOW-REASONING-AGENT-RUNBOOK.md`.
2. Read `00-AGENT-EXECUTION-RULES.md`.
3. Read `01-P0-MASTER-TRACKER.md`.
4. Read the row for the current task in `15-PER-TASK-TESTING-VERIFICATION-MATRIX.md` **before editing code**.
5. Consult `17-SOURCE-AUTHORITY-DEPENDENCY-MAP.md` whenever the task touches a product/business boundary.
6. If consolidation is not complete, execute the first non-DONE `INT-xx` task from `02-INTEGRATION-CONSOLIDATION-TASKS-PRD-DLD.md`.
7. After `INT-13 P0_CONSOLIDATED_BASELINE_READY`, execute only dependency-unblocked P0 tasks.
8. Finish with `14-FINAL-P0-RELEASE-CERTIFICATION.md`.
9. Only after final certification open the PR from `integration/p0-production-ready` to `release/phase-2`.

## Core rule

All implementation continues on **this one branch**. Existing feature branches are historical implementation sources used only during the initial consolidation stage. After their useful work is consolidated, do not continue development on them.

Every small task follows:

```text
mark IN_PROGRESS
→ implement only that task
→ focused verification
→ commit immediately
→ update tracker/evidence
→ commit tracker
→ STOP
```

This is intentionally optimized for low-reasoning agents and interrupted execution windows.


## Testing authority

`15-PER-TASK-TESTING-VERIFICATION-MATRIX.md` is mandatory. A code task cannot be marked DONE with only a successful build; its task-specific positive, negative, security, regression and concurrency/idempotency checks must be satisfied where listed.


## Active development tracker policy

`01-P0-MASTER-TRACKER.md` is the **remaining-development-only** tracker.

Already delivered/completed work is intentionally removed from its active task tables and retained in evidence/audit documents.

Release/Phase-2 reconciliation authority:
- `38-RELEASE-PHASE2-TRACKER-RECONCILIATION.md`

Do not re-add P2C-11, P2C-12/P2C-12.2, Stage-A consolidation, N00–N06, or A00 as development work unless a concrete regression reopens the smallest affected task.
