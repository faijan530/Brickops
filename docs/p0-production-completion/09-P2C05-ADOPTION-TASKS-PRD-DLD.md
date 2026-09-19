# P2C-05 Trial Activation & Adoption Tracking — Small-Task PRD + DLD

> **OUT OF CURRENT P0 SCOPE — 2026-09-19**  
> Historical planning reference only. Do not execute or count these tasks for `integration/p0-production-ready`. Current authority is `01-P0-MASTER-TRACKER.md` + `44-P0-ACTIVE-REMAINING-WORK-DETAILS.md`.


Execution branch: `integration/p0-production-ready`
Hard gate: P2B-05A canonical onboarding must already be merged. P2A-02 remains subscription authority.

## AD05-00 — Dependency Contract Gate
Verify the current integration branch exposes canonical onboarding status/steps from completed P2B-05A and subscription/trial authority from P2A-02. Do not create another branch. No substitute onboarding fields.

## AD05-01 — Adoption Projection Schema
Add TenantAdoption with state NOT_STARTED/SETTING_UP/ACTIVATED/INACTIVE, activatedAt, activationEventType, lastMeaningfulActivityAt, lastEvaluatedAt, optional safe setup projection. Projection must be rebuildable; not entitlement authority.

## AD05-02 — Milestone Projection
Track first-achieved timestamps needed for product adoption only: first plant/master/customer/vendor/purchase/production/sale/payment/report where approved. Reconcile onboarding milestones from P2B-05A rather than duplicating truth.

## AD05-03 — Meaningful Activity Hooks
Post-commit hooks/events for successful purchase/production/sale/customer payment/material sale and other approved operations. Failure of adoption projection never rolls back business transaction. Idempotent retries.

## AD05-04 — Activation Evaluator
Canonical setup minimum complete AND at least one qualifying real operation => ACTIVATED once. Login/page view/notification open do not activate. Two simultaneous first operations produce one original activatedAt.

## AD05-05 — Inactivity + Reconciliation
Configurable no-meaningful-activity threshold; retain original activatedAt when tenant returns. Periodic bounded reconciliation repairs stale projection from authoritative data. Trial/subscription status remains separate.

## AD05-06 — Tenant Setup/Next-Step UX
GET `/adoption/me`; show canonical setup + next useful action, not irrelevant forced modules. Mobile/Web same DTO. No client endpoint can set ACTIVATED.

## AD05-07 — Platform Admin Adoption View
Trial day/state/setup/first operation/last meaningful activity/activated; filters for ending-soon and state. No detailed tenant ledgers/amounts. Trial extension only via P2A-02 privileged policy.

## AD05-08 — Certification
E2E: register paid-plan trial → NOT_STARTED → canonical setup SETTING_UP → first real operation ACTIVATED → verified payment remains P2A-02 paid truth. BOLA/security/concurrency/reconciliation/business-reset policy tests. remain on the integration branch for final combined certification.
