# BrickOps P0 — Low-Reasoning Agent Runbook

Status: **MANDATORY EXECUTION CONTRACT**
Branch: `integration/p0-production-ready`

This runbook exists so an agent with limited reasoning can continue safely without inventing architecture or losing work.

## 1. Start every execution exactly this way

```bash
git fetch origin
git switch integration/p0-production-ready
git status
git log -5 --oneline
```

Then read, in this order:
1. `README.md`
2. `00-AGENT-EXECUTION-RULES.md`
3. `01-P0-MASTER-TRACKER.md`
4. `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`
5. current active task's supporting historical PRD/DLD section only when doc 44 points to that domain
6. `15-PER-TASK-TESTING-VERIFICATION-MATRIX.md` as a verification reference; ignore rows for IDs removed by docs 01/44
7. `17-SOURCE-AUTHORITY-DEPENDENCY-MAP.md` if the task touches a parent product contract.

**Authority rule:** docs 01 and 44 decide whether a task exists. Older catalogues/matrix rows never reactivate a removed task.

Do not read dozens of unrelated modules and do not start multiple task IDs.

## 2. Select the task deterministically

Use only `01-P0-MASTER-TRACKER.md` + `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`.

Selection order:
- resume the single active `VERIFYING` / `IN_PROGRESS` task first;
- otherwise choose one dependency-unblocked mandatory task from doc 01;
- never execute historical INT, N00-N06, A00, A06, old CS00-CS07, old W00-W07, removed gate tasks, or optional tasks unless the master tracker explicitly reopens the smallest concrete gap;
- work on exactly one active task ID at a time.

If an old PRD/DLD conflicts with docs 01/44 about whether work is still required, **docs 01/44 win**. Use the old document only for domain intent.

## 3. Before editing code

Write a tiny internal checklist:
- current task ID;
- requirement in one sentence;
- files/modules likely touched;
- DB migration needed? yes/no;
- backend? Web? Mobile?;
- exact tests required by the testing matrix;
- existing implementation that must be preserved.

Inspect the current implementation before writing new code. Prefer extension/reuse over duplicate services, state machines, tables, calculations or endpoints.

## 4. Make the smallest production-safe change

Rules:
- no unrelated refactor;
- no drive-by formatting;
- no new abstraction unless required by the current task;
- no hardcoded tenant/business data;
- no direct production-data cleanup;
- no old migration edits;
- no client-side duplicate financial/stock authority;
- no bypass of tenant/plant/RBAC checks.

If the task is larger than one safe commit, split within the same task:
schema → backend → Web/Mobile → tests → tracker evidence.

Commit each stable slice immediately.

## 5. Mandatory STOP/BLOCK conditions

Do **not guess**. Mark the task BLOCKED and record evidence when any of these occurs:

1. A hard dependency required by the task is missing.
2. The task requires destructive migration/backfill whose safety is not specified.
3. Parent PRD and current production behavior conflict materially.
4. Two existing domains both appear to own the same business truth.
5. A new external provider/commercial policy/legal/privacy decision is required but not specified.
6. A financial/stock correction would require direct DB edits or hard delete.
7. A merge conflict cannot be resolved from current release behavior + parent requirement.
8. A baseline test fails before the task's changes and the failure prevents trustworthy verification.
9. Required tenant/plant authorization semantics are unclear.
10. Completing the task would require silently expanding scope into another P0/P1 module.

A low-reasoning agent is expected to stop safely rather than invent a decision.

## 6. Testing before DONE

Use the exact testing-matrix row.

Minimum rule:
- business behavior change → focused automated test required;
- tenant/plant data → security negative test required;
- retryable/transactional operation → idempotency/concurrency test required;
- migration → disposable PostgreSQL migration verification required;
- Web/Mobile behavior → relevant build/type + focused test required;
- module-final task → broader regression/E2E required.

Build/typecheck alone is never sufficient for a business-rule task.

## 7. Diff review before commit

Check:
```bash
git status
git diff
```

Reject accidental:
- secrets;
- test credentials;
- mock/fake production data;
- generated junk;
- package-lock churn without dependency reason;
- disabled tests;
- commented-out validation;
- TODO bypasses;
- broad `any`/authorization weakening;
- unrelated files.

## 8. Commit immediately

Use narrow messages:
```text
feat(<domain>): ...
fix(<domain>): ...
test(<domain>): ...
docs(p0): ...
```

Do not accumulate several tracker tasks in one commit.

## 9. Update tracker evidence

Paste the evidence template from the testing matrix:
- task;
- implementation SHAs;
- migration;
- focused tests;
- regressions;
- static/build;
- security/isolation;
- concurrency/idempotency;
- manual verification;
- result;
- limitations.

If mandatory evidence is incomplete, status is `VERIFYING`, not `DONE`.

## 10. Stop after one task

Once evidence is committed:
- verify clean/understood working tree;
- report task result;
- STOP.

The next execution window can safely resume from Git + tracker.
