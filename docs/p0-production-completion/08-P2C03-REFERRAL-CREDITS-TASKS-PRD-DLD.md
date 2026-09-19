# P2C-03 Referral Rewards, Promotions & Subscription Credits — Small-Task PRD + DLD

> **OUT OF CURRENT P0 SCOPE — 2026-09-19**  
> Historical planning reference only. Do not execute or count these tasks for `integration/p0-production-ready`. Current authority is `01-P0-MASTER-TRACKER.md` + `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`.


Execution branch: `integration/p0-production-ready`
P2A-02/P2A-03 are authorities for subscription/billing/public registration. Notifications are optional for core reward truth.

## R03-00 — Baseline/Branch Contract
After INT-13, document the current integration branch's billing event/provider reconciliation authority, plan codes/cycles, public registration handoff and audit conventions. Do not create another branch and do not write feature code.

## R03-01 — Referral Identity & Rules
Add ReferralProgramMember stable unique tenant code and configurable ReferralProgramRule with effective dates/eligible plans/cycles/qualification count/settlement delay/reward semantics. No hard-coded 3-month accounting. Platform-admin-only rule mutation.

## R03-02 — Referral Capture & Binding
Public code validation server-side; bind referred tenant once at registration/account creation; deterministic precedence; invalid/self/duplicate states; retries create one relationship. Browser/local storage is not reward authority.

## R03-03 — Qualification Projection
Listen only to verified P2A-02 payment lifecycle/reconciliation. Annual/monthly rule evaluation with settlement delay/cycle count. Refunded/reversed/disputed qualifying payment can disqualify/reverse according to policy. Exactly-once event processing.

## R03-04 — SubscriptionCredit Ledger
Add immutable/auditable credit model with original/remaining amount/status/source/expiry. Do not mutate subscription expiry as accounting shortcut. Issue referral reward + credit transactionally with unique referral/rule-version identity.

## R03-05 — Billing Credit Consumption
Integrate P2A-02 invoice/checkout calculation: show credit separately, never negative invoice, remaining payable goes to provider, partial credit exact, concurrent checkout cannot double-consume, historical paid invoice never rewritten.

## R03-06 — Promotions
Add simple Promotion/code: validity dates, eligible plans/cycles, max redemptions, tenant/new-tenant policy and supported benefit types only. Revalidate at billing authority point. No complex stacking; explicit deterministic stacking policy.

## R03-07 — Tenant Refer & Earn UX
Show referral link/share/copy, simple lifecycle/reward status, no referred tenant private billing detail. WhatsApp share may reuse P2C-02 when available but must not block code copy/link.

## R03-08 — Platform Admin + Anti-Abuse
Rules/promos/referrals/credits search and privileged adjustment with actor+reason. Basic anti-abuse: self referral, deleted/recreated identity signals where available, duplicate reward, unverified callback. No MLM/tree.

## R03-09 — Certification
Concurrency: webhook+reconciliation → one reward; two workers → one credit; partial consumption; promo expiry between validate/checkout. E2E registration through code → qualifying verified payment → credit → renewal consumption. Billing regressions + security. remain on the integration branch for final combined certification.
