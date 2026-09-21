# ALL-P0 Final Release Certification — PRD + DLD

Execution branch: `integration/p0-production-ready`
Final target after PASS: `release/phase-2`.

Runs only after every required P0 module task is DONE/NOT_REQUIRED with evidence.

## REL00 — Tracker/Branch/Merge Integrity
Verify every P0 feature PR is merged into current `release/phase-2`; no required commits remain only on feature branches; no feature branch is treated as production truth. Confirm migrations appear once, no conflict-resolution regressions, clean release worktree/tag candidate. Record merge SHAs/PRs.

## REL01 — Database + Security Integrity
Against production-like populated PostgreSQL:
- apply full migration chain from current production baseline;
- verify no destructive/unbounded backfill;
- tenant/plant isolation;
- BOLA/IDOR negative matrix;
- role permissions;
- session revocation;
- stock invariants;
- billing/credits/plan usage;
- audit immutability;
- support attachment/access boundaries;
- notification outbox/delivery isolation.
No unresolved migration or data-integrity defect.

## REL02 — Combined Backend/Web/Mobile Regression
Run focused suites plus combined E2E for:
- auth/onboarding/session;
- multi-plant;
- purchase/material inventory;
- production/reversal/curing;
- finished stock/damage;
- sales/GST/invoices;
- customer payment/statement/unified PDF/share;
- vendor/labour/expense/cashier;
- notifications;
- referral/credits;
- adoption/acquisition;
- plan usage;
- support;
- offline/idempotency;
- web production build;
- mobile type/tests/build-readiness checks used by project.
Provider boundaries may use deterministic stubs/sandboxes; internal domain/database logic must be real.

## REL03 — Release Candidate Review
Manual mobile-first smoke with representative tenant roles and at least two plants. Verify no fake/hard-coded data, no broken navigation, acceptable empty/loading/error states, PDF readability, share behavior, stock/financial totals, migration readiness, env/config documentation, provider-disabled graceful degradation. Record known limitations; P0 limitation requires explicit decision before master.

## Exit
Only after REL00–REL03 PASS:
`release/phase-2` becomes the certified P0 release candidate. Then create the controlled PR/release process toward `master`; never cherry-pick random P0 feature commits directly to master.
