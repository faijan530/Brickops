# INT-13 — P0_CONSOLIDATED_BASELINE_READY Declaration

Status: **DONE**  
Declaration: **P0_CONSOLIDATED_BASELINE_READY**  
Branch: `integration/p0-production-ready`

## What this declaration means

The historical-source consolidation stage is complete. All further P0 implementation must occur on the integration branch.

This declaration is **not** a production-release certification. Final executable database/backend/Web/Mobile certification remains owned by REL00–REL03.

## Stage-A evidence

INT-00 through INT-12 are DONE with committed evidence.

Historical-source handling:
- Customer Statement/PDF PR #45: merged into integration;
- Notifications PR #46: closed unmerged after controlled port and semantic audit;
- Customer Communication PR #47: closed unmerged after controlled port and semantic audit;
- P2C-11: already contained; no re-merge;
- P2C-12: already contained; no re-merge;
- additional stale branches: classified in INT-11; no additional safe P0 merge required.

## Current branch relationship

`integration/p0-production-ready` remains ahead of and not behind `release/phase-2`.

Last INT-12 GitHub comparison:
- ahead: 198 commits;
- behind: 0;
- release merge base: `fe468f426923d04e36dcaf486efc9f0fb286fdad`.

No release commit is omitted by the integration branch.

## Authoritative documentation

The P0 documentation pack and evidence chain are present under:

`docs/p0-production-completion/`

including:
- tracker;
- integration PRD/DLD;
- Notifications task PRD/DLD;
- P2B-05A task PRD/DLD;
- P2B-05D task PRD/DLD;
- Customer Statement task plan;
- Phase-2C P0 task plans;
- per-task verification matrix;
- low-reasoning runbook;
- source/dependency authority map;
- INT-02 through INT-12 audit evidence.

## Consolidation defects already fixed

Notable corrections made before this declaration include:
- unified statement period-scoped advance correctness;
- notification targeting/token/pagination/deep-link/urgent-policy defects;
- customer communication current-balance/file/PDF/customer-branding defects;
- P2C-12 responsible-person role restriction;
- remaining Mobile invoice platform-branding fallback;
- Owner operational plant scope incorrectly becoming membership-limited.

The latest Owner scope fix is:
- `7c7f579a8dee4a8c23cfa52dd2496a6066ffa9c7`
with focused regression:
- `0858c8eb0cd9d84bb29969cbabe30a87531d2c24`.

## Known remaining P0 work is explicit

Nothing below is hidden by the readiness declaration.

Examples:
- Notifications durable outbox/delivery/retry/evaluators → N04–N07;
- own sessions, tenant business profile/logo, plant invalidation/onboarding → A01–A07;
- production masters/variance/cost/reversal/correction → D00–D08;
- Customer Statement centralized plant authorization and production PDF certification → CS00–CS07;
- Phase 2C curing/referral/adoption/acquisition/help/support completion → their tracked tasks;
- existing Invoice/Statement source authorization gaps → A05/CS03;
- Unicode document rendering → CS02/CS07;
- final executable migrations/regression/E2E → REL01/REL02.

## Historical branch rule from this point

Historical feature branches are frozen as implementation references.

Do not:
- merge stale Notifications/WhatsApp/Profile/Sales Edit branches into the integration branch;
- resurrect stale whole-file behavior;
- build duplicate financial/security/document authority.

If historical code is useful during a task, port the minimum compatible logic only after reconciling it with current integration authority.

## Verification level

INT-13 is declared at the agreed **manual/static consolidation level**.

No CI/GitHub workflow was used.
No claim is made that final release build/test/database suites have already run.

That executable gate remains mandatory before release/phase-2 merge.

## Result

**P0_CONSOLIDATED_BASELINE_READY**

Stage B/C/D P0 implementation may now proceed one small task/commit at a time on `integration/p0-production-ready`.
