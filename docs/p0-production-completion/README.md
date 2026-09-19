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
4. Read `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`.
5. Use `15-PER-TASK-TESTING-VERIFICATION-MATRIX.md` only as a verification reference for the active ID.
6. Consult `17-SOURCE-AUTHORITY-DEPENDENCY-MAP.md` when a task touches a product/business boundary.
7. Execute only a dependency-unblocked mandatory ID listed in docs 01/44.
8. Finish with REL00-REL03 / `14-FINAL-P0-RELEASE-CERTIFICATION.md`.
9. Only after final certification open the PR from `integration/p0-production-ready` to `release/phase-2`.

Historical INT/task catalogues are not an execution queue anymore.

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

Release/Phase-2 reconciliation/cleanup authority:
- `38-RELEASE-PHASE2-TRACKER-RECONCILIATION.md` — earlier reconciliation history.
- `43-RELEASE-PHASE2-P0-TRACKER-REAUDIT.md` — latest cleanup evidence.
- `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md` — current detailed active scope.

Do not re-add Phase-2-delivered, historical, gate-only or optional tasks as mandatory development work unless a concrete regression/new product decision explicitly reopens the smallest affected scope.
