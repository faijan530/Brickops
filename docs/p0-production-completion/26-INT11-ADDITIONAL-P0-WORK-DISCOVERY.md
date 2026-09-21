# INT-11 — Additional Already-Developed P0 Work Discovery

Status: **DONE**  
Verification mode: manual GitHub branch/PR inventory + current P0 tracker/PRD authority comparison. No CI/GitHub workflow used.

## Goal

Find useful P0 implementation that exists outside the consolidated branch without blindly merging stale branches.

Authority order used:
1. current P0 tracker/task catalog;
2. authoritative Confluence PRD/DLD;
3. current release/integration behavior;
4. stale feature branches only as historical implementation evidence.

## Branch/PR inventory outcome

### 1. `feature/cashier-add-external-funds`

PR #44 was already merged into `release/phase-2`.

The integration branch contains the merged feature. The historical feature branch has one later unique commit, but its only effective diff is an unrelated stale marketing `PremiumHero.tsx` change.

Decision: **NO P0 PORT / NO RE-MERGE.**

The actual external-funds capability remains part of the consolidated baseline. The post-merge marketing drift is not related to the cashier feature.

### 2. `feature/p2a-e12-forgot-password-admin-assisted`

Fully contained by the integration branch.

Decision: **ALREADY CONTAINED.**

P2B-05A A00/A07 should preserve and certify this implementation rather than rebuild forgot-password.

### 3. `feature/p2a-e13-professional-invoice-billing-documents`

Fully contained by the integration branch.

Decision: **ALREADY CONTAINED.**

Customer Statement/PDF and final document certification must preserve the current invoice/document implementation.

### 4. `feature/sales-entry-edit`

The branch has six unique historical commits and a large implementation across backend, Web and Mobile.

However the authoritative P2A-E05 Sales/Dispatch/Invoice PRD states:

- issued invoice snapshots remain immutable;
- **do not edit finalized sale totals directly**;
- correction uses cancellation/return/adjustment/reissue semantics.

The stale Sales Edit branch introduces direct sale-edit infrastructure and therefore is not a safe automatic P0 import.

Decision: **NOT P0 / DO NOT MERGE.**

If a future approved requirement permits editing draft/unfinalized sales, it must be designed explicitly around invoice/stock/customer-ledger/GST immutability. The current stale branch is not authority for that policy.

### 5. `feature/user-profile-update`

Unique stale implementation adds:
- `GET /auth/profile` / `GET /auth/me`;
- `PATCH /auth/profile`;
- `POST /auth/change-password`;
- Web profile UI;
- mixed personal + business editing.

This is **not equivalent** to P2B-05A A02/A03.

Problems with using it as-is:
- personal User fields and Tenant business fields are mixed into one auth endpoint;
- tenant address is inferred/updated through the first Plant instead of a canonical Tenant business-profile model;
- no defaultTimezone/defaultLocale contract;
- no tenant-logo storage contract;
- no own-session visibility/revocation contract;
- stale auth service/routes predate current password-recovery and active-plant hardening;
- direct whole-file merge risks regressing current auth behavior.

Decision: **DO NOT MERGE. HISTORICAL REFERENCE ONLY.**

Potentially reusable later:
- profile-page UX ideas;
- change-password UX;
- field-level validation ideas.

A02/A03/A07 must implement against the current consolidated auth/tenant/session architecture.

### 6. `feature/profile-avatar`

Overlaps heavily with `feature/user-profile-update` and adds Settings/Security UI structure.

It does not provide the required safe Tenant logo object-storage contract. The “avatar/profile” work is personal/settings UI, not P2B-05A Tenant business identity.

Decision: **DO NOT MERGE. HISTORICAL UI REFERENCE ONLY.**

The Settings/Security surface may be consulted during A01/A07, but only narrowly ported after the current backend contract exists.

### 7. `feature/android-mobile-fixes`

Fully contained by the integration branch.

Decision: **ALREADY CONTAINED.**

No mobile baseline re-merge is required.

## P0 classification result

No additional stale feature branch requires a controlled merge before INT-12.

Useful historical implementation that may inform later tasks:
- profile/settings UI → A01/A02/A07 reference only;
- existing Forgot Password → preserve/certify in A00/A07;
- current professional invoice documents → preserve during CS/REL certification.

Explicitly excluded:
- direct finalized Sales Edit branch;
- post-merge marketing drift from cashier branch;
- stale auth/profile whole-file merges.

## Safety conclusion

**PASS.**

INT-11 did not introduce code because no unique branch was both:
1. required by the current P0 authority, and
2. safe to port before module-level reconciliation.

All remaining P0 implementation should occur only after INT-13 on the current `integration/p0-production-ready` branch.
