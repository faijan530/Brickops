# BrickOps P0 Production-Ready Program

**Authoritative working branch:** `integration/p0-production-ready`  
**Base/integration target:** `release/phase-2`  
**Master:** intentionally out of scope for this program until Phase-2/P0 is certified.

## Purpose

This directory is the single execution authority for consolidating all already-developed P0 work, completing every remaining P0 requirement, and certifying one production-ready branch before merging back to `release/phase-2`.

## Required execution order

1. Read `16-LOW-REASONING-AGENT-RUNBOOK.md`.
2. Read `00-AGENT-EXECUTION-RULES.md`.
3. Read `01-P0-MASTER-TRACKER.md` — this is the single scope/task authority.
4. Use `15-PER-TASK-TESTING-VERIFICATION-MATRIX.md` only as a verification reference for the current active ID.
5. Consult `17-SOURCE-AUTHORITY-DEPENDENCY-MAP.md` when a task touches a product/business boundary.
6. Execute only a dependency-unblocked mandatory ID listed in `01-P0-MASTER-TRACKER.md`.
7. Finish with REL00-REL03 / `14-FINAL-P0-RELEASE-CERTIFICATION.md`.
8. Only after final certification open the PR from `integration/p0-production-ready` to `release/phase-2`.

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

`01-P0-MASTER-TRACKER.md` is the **single authoritative scope and task tracker**. It contains completed scope, already-integrated scope, every remaining task, task details, dependency order and counts.

Supporting evidence:
- `38-RELEASE-PHASE2-TRACKER-RECONCILIATION.md` — historical reconciliation.
- `43-RELEASE-PHASE2-P0-TRACKER-REAUDIT.md` — scope correction evidence.
- `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md` — superseded pointer only.

Do not re-add Phase-2-delivered, historical or excluded product modules unless the product owner explicitly changes scope.
