# REL03 — Production Release Candidate Review

Status: **READY — source/code/evidence RC review PASS; final closure/merge authorization blocked only by REL01 populated-database migration rehearsal**  
Branch: `integration/p0-production-ready`  
Merge target: `release/phase-2`  
Date: 2026-09-19

## Purpose

REL03 is the final production-release-candidate review.

All code, Web, Mobile and evidence review that can be completed from the repository/session has been performed.

The only remaining release blocker is external execution of REL01's 14 forward migrations against an isolated populated BrickOps database clone/branch.

## Branch relation

At RC review:

- integration branch is ahead of `release/phase-2`;
- integration branch is **0 commits behind**;
- no release baseline commit is missing.

## Approved scope

Completed:
- Notifications N00-N07;
- Auth/Tenant/Plant A00-A05 + A07;
- A06 NOT_REQUIRED;
- Production D00-D08;
- Customer Statement CS-R01-CS-R02;
- Customer Communication W-R01-W-R02;
- REL00;
- REL02.

REL01:
- static DB/security/integrity PASS;
- populated DB migration rehearsal OPEN.

REL03 final merge authorization therefore remains blocked by REL01 only.

## Overall Backend review

Final review includes:

- canonical tenant/Plant scope on changed operational/financial services;
- zero-membership non-Owner fails closed;
- Owner explicit all-Plant authority retained;
- customer full-account financial visibility scoped safely;
- invoice/receipt/statement source authorization aligned;
- stock/material/finished-goods mutation paths remain server-authoritative;
- Production reversal/correction integrity preserved;
- customer/vendor/cashier/payment integrity reviewed;
- P2C-11/P2C-12 existing behavior retained;
- notifications remain tenant/Plant-aware and deduped;
- no false communication delivery/read semantics.

REL01/REL02 fixes close the final cross-cutting scope/RBAC defects found during release review.

## Web review

Final Web review verifies:

- customer create/payment mutations shown only to Owner/Manager;
- sales create/payment/cancel mutations shown only to Owner/Manager;
- Supervisor/read-only surfaces remain read-only where backend permits reads;
- statement period vs current-account totals are clearly distinguished;
- backend-generated PDFs remain authoritative;
- no fake/mock financial values were added;
- share fallback behavior remains truthful.

Result: PASS.

## Mobile review

Final Mobile review verifies:

- global Plant reselection cannot be bypassed by navigation;
- server reselection requirement propagates to app state;
- reselection gate clears only after server-confirmed selection;
- offline restart preserves an already saved Plant rather than clearing it solely because network hydration failed;
- customer/sales mutation UI is restricted to Owner/Manager;
- direct Sale Type Chooser route blocks read-only mutation;
- Material Sale Settings blocks read-only mutation;
- fake GST fallback data was removed;
- Production reversal/correction remain online-only;
- authenticated backend PDF sharing remains authoritative.

Result: PASS.

## REL02 certification

Combined manual/static Backend/Web/Mobile regression is certified in:

`62-REL02-COMBINED-BACKEND-WEB-MOBILE-REGRESSION-CERTIFICATION.md`

Result: PASS.

## Migration sequence

Exactly 14 forward migrations are added after `release/phase-2`:

1. notifications;
2. notification outbox;
3. notification delivery;
4. notification condition state;
5. operational alert evaluator index;
6. tenant profile;
7. tenant logo;
8. Plant metadata/default;
9. active Plant reselection;
10. Production Machine/Shift masters;
11. structured Production references;
12. direct Production cost;
13. Production reversal;
14. Correct Entry lineage.

REL01 static review found:
- no destructive table/column drop;
- no truncate/data-delete migration;
- no destructive historical stock/financial rewrite;
- safe ordering/default/backfill review PASS.

Still required:
apply these 14 migrations to an isolated populated BrickOps DB clone and validate migrated state.

## Repository hygiene

Final tree comparison against `release/phase-2` found:

- no `.github/workflows` changes;
- no CI/GitHub Actions introduced;
- no source-path changes for excluded modules:
  - Curing;
  - Referral Rewards;
  - Promotions/Subscription Credits;
  - Acquisition;
  - Adoption;
  - Contextual Help;
  - Customer Support/Assisted Service;
  - screen-sharing/support-provider work.

No excluded module is a release blocker.

## Known limitations

1. REL01 populated-database migration rehearsal is not executable from the currently connected Neon workspace because it exposes zero projects.
2. Customer document Type1 PDF renderers use deterministic `[U+XXXX]` fallback for unsupported non-Latin scripts. Native embedded Hindi/Arabic/Urdu glyph rendering is not claimed.
3. WhatsApp sharing is provider-independent native/device sharing and deep-linking, not Meta Business API delivery tracking.

These are documented; only item 1 blocks merge.

## Merge readiness

Code/source/evidence status:
**READY**

Final merge authorization:
**NOT YET**, solely because REL01 populated-database migration rehearsal has not actually run.

Required final sequence:

```text
obtain authorized BrickOps populated DB clone/branch
→ apply 14 migrations in order
→ verify representative tenant/Plant/stock/financial data + constraints
→ mark REL01 DONE
→ mark REL03 DONE
→ open PR integration/p0-production-ready → release/phase-2
```

## Result

**REL03 source-level RC review: PASS / READY.**

**Final REL03 closure is blocked only by REL01 populated-database migration rehearsal.**
