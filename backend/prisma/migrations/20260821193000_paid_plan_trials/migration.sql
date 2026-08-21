-- P2A-02 paid-plan trials migration.
-- Preserve historical FREE records and all tenant business data, but retire FREE
-- from acquisition and prevent it from being re-enabled as a public active plan.

UPDATE public."SaasPlan"
SET "isPublic" = false,
    "status" = 'INACTIVE'::public."EntityStatus",
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "code" = 'FREE';

-- Existing permanent-FREE tenants retain all tenant/business rows and subscription
-- history, but FREE no longer grants operational access. They can authenticate and
-- use the subscription/billing surface to select a paid plan.
UPDATE public."TenantSubscription" AS subscription
SET "status" = 'EXPIRED'::public."SubscriptionStatus",
    "graceEndsAt" = NULL,
    "cancelAtPeriodEnd" = false,
    "updatedAt" = CURRENT_TIMESTAMP
FROM public."SaasPlan" AS plan
WHERE subscription."planId" = plan."id"
  AND plan."code" = 'FREE'
  AND subscription."status" IN (
    'TRIAL'::public."SubscriptionStatus",
    'ACTIVE'::public."SubscriptionStatus",
    'PAST_DUE'::public."SubscriptionStatus",
    'GRACE'::public."SubscriptionStatus"
  );

-- Any legacy paid-to-FREE transition that has not yet completed must be cancelled
-- before the provider can reconcile it into a permanent FREE subscription.
UPDATE billing."SubscriptionChangeRequest"
SET "status" = 'CANCELLED',
    "completedAt" = COALESCE("completedAt", CURRENT_TIMESTAMP),
    "metadata" = COALESCE("metadata", '{}'::jsonb) || '{"cancelledByMigration":"paid-plan-trials"}'::jsonb,
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "changeType" = 'TO_FREE'
  AND "status" IN ('PENDING', 'PROVIDER_PENDING', 'AWAITING_AUTH', 'SCHEDULED');

-- Bounded trial-expiry worker lookup. Request-time expiry enforcement remains the
-- source of truth, so this index is for lifecycle persistence/analytics efficiency.
CREATE INDEX IF NOT EXISTS "TenantSubscription_status_trialEndsAt_idx"
  ON public."TenantSubscription" ("status", "trialEndsAt");

-- Defense in depth: historical FREE may remain for referential integrity but can
-- never again become an active public acquisition plan accidentally.
ALTER TABLE public."SaasPlan"
  DROP CONSTRAINT IF EXISTS "SaasPlan_free_retired_check";

ALTER TABLE public."SaasPlan"
  ADD CONSTRAINT "SaasPlan_free_retired_check"
  CHECK (
    "code" <> 'FREE'
    OR ("isPublic" = false AND "status" = 'INACTIVE'::public."EntityStatus")
  ) NOT VALID;

ALTER TABLE public."SaasPlan"
  VALIDATE CONSTRAINT "SaasPlan_free_retired_check";
