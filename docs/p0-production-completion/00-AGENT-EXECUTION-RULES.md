# BrickOps P0 Completion — Low-Reasoning Agent Execution Rules

Status: **AUTHORITATIVE**
Repository: `jasiqlabs/brick-ops`
Authoritative working branch: `integration/p0-production-ready`
Base and final merge target: `release/phase-2`

## 1. Branch policy

For this program:
- treat `release/phase-2` as the current main/integration baseline;
- do not touch `master`;
- perform all P0 consolidation and remaining development on `integration/p0-production-ready`;
- do not create module/task feature branches unless the user explicitly changes this policy;
- old feature branches are historical code sources only.

The working branch was created from:
`release/phase-2@fe468f426923d04e36dcaf486efc9f0fb286fdad`.

After initial consolidation, every new implementation commit must land directly on the authoritative working branch.

## 2. Mandatory one-task execution loop

For every tracker task:

1. Verify branch is exactly `integration/p0-production-ready`.
2. Run `git status`; understand every existing change.
3. Follow `16-LOW-REASONING-AGENT-RUNBOOK.md`, then read this file, the master tracker, the current task's PRD/DLD section, **and the exact task row in `15-PER-TASK-TESTING-VERIFICATION-MATRIX.md`**. Consult `17-SOURCE-AUTHORITY-DEPENDENCY-MAP.md` when ownership/dependency is relevant.
4. Before coding, identify the touched backend/Web/Mobile/schema areas and the exact focused tests required by that matrix row.
5. Mark the task `IN_PROGRESS` in the tracker and commit that tiny tracker change when practical.
6. Implement **only one task ID**.
7. Run every mandatory test/check from the task's testing-matrix row. If a new business rule has no focused automated test, add one before DONE.
8. Fix only defects caused/exposed by that task that are necessary for its acceptance criteria.
9. Review `git diff` for unrelated changes, debug code, generated junk, secrets, hardcoded data and accidental formatting churn.
10. Commit implementation immediately.
11. Record commit SHA, tests, migration evidence, security/concurrency evidence and limitations in the tracker.
12. Mark `DONE`, `BLOCKED`, or `VERIFYING`; commit the tracker evidence.
13. STOP. Do not automatically begin the next task.

Never leave multiple tracker tasks uncommitted in one working tree.

## 3. Resume-after-interruption protocol

On every new execution window:

```bash
git fetch origin
git switch integration/p0-production-ready
git status
git log -5 --oneline
```

Then:
- read the tracker;
- if a task is `IN_PROGRESS`, resume only that task;
- if the working tree is dirty, understand it before doing anything else;
- never restart a `DONE` task from scratch;
- never reset/discard unknown work merely to get a clean tree.

## 4. Commit discipline

Prefer small commits such as:
- `docs(p0): start INT-05 notification consolidation`
- `merge(p0): consolidate customer statement implementation`
- `feat(auth): add own session listing`
- `test(auth): cover session revocation isolation`
- `docs(p0): close A01 with verification evidence`

Schema/migration, backend, web, mobile and tests may be separate commits when that reduces risk.

## 5. Initial feature-branch consolidation rule

Do not assume an old feature branch is safe because it contains working code.

For every historical branch:
1. compare it against current authoritative working branch;
2. classify it as CLEAN_AHEAD, DIVERGED, or ALREADY_CONTAINED;
3. merge only as prescribed by the INT tracker task;
4. preserve current `release/phase-2` behavior when conflicts expose newer code;
5. preserve the integration branch's `docs/p0-production-completion/**` files — old branch copies never override this documentation;
6. run focused tests immediately after each consolidation;
7. do not continue development on the old branch afterwards.

No force-push/rebase is required for historical shared branches.

## 6. Production data invariants

Every task must preserve:
- tenant isolation;
- plant isolation and active-plant rules;
- server-side RBAC/permissions;
- existing live API compatibility unless the task intentionally adds an endpoint;
- current production data;
- forward-only production-safe migrations;
- idempotency/retry behavior;
- immutable/auditable posted financial and inventory history;
- no silent hard-delete of posted business records;
- no negative stock due to reversal/correction;
- no cross-tenant/cross-plant foreign reference acceptance;
- no recalculation of historical snapshots from mutable current configuration;
- no secrets/tokens/private payloads in logs;
- provider/analytics/notification/support failure must not roll back valid core business transactions.

## 7. Database/migration rules

Before schema work:
- inspect current Prisma schema;
- inspect all existing migrations touching the same table/enum;
- never edit a migration that may already have been applied;
- prefer additive nullable/default-safe changes;
- existing populated rows must remain valid;
- backfills must be bounded, deterministic and safe;
- add indexes/uniques/FKs deliberately;
- run Prisma validation/generation;
- test against PostgreSQL behavior where transactions/concurrency matter.

A task is not production-ready merely because SQLite/mocks/typechecking pass.

## 8. API/security rules

Every non-public endpoint must:
- authenticate;
- derive tenant/user from trusted auth context;
- enforce tenant and plant scope server-side;
- enforce role/permission server-side;
- validate IDs/payloads;
- prevent BOLA/IDOR;
- return stable business conflict/error codes where the client needs deterministic handling.

Public acquisition/referral/promo endpoints must server-validate all codes and never trust browser claims for paid, activated, reward or entitlement state.

## 9. Web/mobile rules

UI must:
- use backend/server-authoritative data;
- never hardcode business records;
- never duplicate financial/stock calculations owned by backend;
- have loading/empty/error/retry states;
- remain responsive/mobile-first;
- preserve back/navigation and unsaved form state where relevant;
- use the same server document endpoints for Web/Mobile where parity is required.

## 10. External-provider rules

Push, WhatsApp, email, AI, analytics, storage and similar providers:
- sit behind an adapter/interface;
- cannot be called inside critical financial/inventory transactions when failure would roll back business state;
- must degrade safely when disabled/unavailable;
- must distinguish initiated vs sent vs delivered truth;
- use outbox/retry where the parent PRD requires durable delivery;
- never expose secrets in DB payloads/logs.

## 11. Verification expectations

Minimum for each task:
- relevant type/static check;
- focused unit/integration tests;
- directly affected regression tests;
- migration/security/transaction manual review.

Final module certification adds broader E2E and Web/Mobile build verification.

Do not claim DONE without evidence.

## 12. Tracker evidence required

A DONE task records:
- implementation commit SHA(s);
- migration name if applicable;
- exact focused verification/tests run;
- PASS/FAIL;
- known limitation or `NONE`;
- merge/source evidence for consolidation tasks.

Statuses:
`NOT_STARTED`, `IN_PROGRESS`, `VERIFYING`, `BLOCKED`, `DONE`, `NOT_REQUIRED`.

## 13. Scope authority

The tracker covers all current P0 work:
- consolidation of already-developed branches;
- P2A-05 Notifications;
- P2B-05A Auth/Tenant/Plant/Onboarding completion;
- P2B-05D Production completion;
- unified Customer Statement/PDF;
- P2C-01/02/03/04/05/10;
- minimum P2C-07 help prerequisite needed by P2C-10;
- P2C-11 and P2C-12 evidence/regression only because already present;
- final combined P0 certification.

No agent may silently add a new ERP-scale subsystem to satisfy one tracker task.


## 14. Mandatory testing authority

The per-task matrix at `15-PER-TASK-TESTING-VERIFICATION-MATRIX.md` is part of the Definition of Done. If the task document and matrix differ, use the stricter test requirement unless the tracker records an explicit architectural correction. A code task must not be marked DONE merely because typecheck/build succeeds.

## 15. Verification mode for this P0 program

**Do not run GitHub Actions, CI pipelines, or workflow dispatches.** The user has explicitly selected manual expert review for this P0 program.

During ChatGPT-led execution, verification means:
- inspect the actual merged/current source code;
- inspect existing automated tests for intended coverage, but do not trigger CI/GitHub workflows;
- manually trace positive, negative, tenant/plant security, idempotency, concurrency and data-integrity behavior in code;
- fix concrete defects found by review;
- record the exact files/flows reviewed in tracker evidence.

The testing matrix remains the **coverage checklist** for what must be reviewed and what local QA should eventually validate, but CI/GitHub-workflow execution is not a completion requirement for this program unless the user explicitly changes this instruction.
