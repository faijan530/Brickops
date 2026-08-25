-- One-time transition window for tenants that were on the historical permanent FREE plan
-- before paid-plan trials retired FREE from operational use.
--
-- Safety constraints:
-- - FREE remains inactive and non-public; this does not restore FREE acquisition.
-- - Only already-expired historical FREE subscriptions with no prior trial/paid period
--   are eligible.
-- - No tenant/business/plant/operational rows are modified.
-- - Existing paid/trial subscriptions are untouched.
-- - The normal TRIAL expiry/access machinery remains the source of truth.

WITH eligible AS (
  UPDATE public."TenantSubscription" AS subscription
  SET "status" = 'TRIAL'::public."SubscriptionStatus",
      "trialStartedAt" = CURRENT_TIMESTAMP,
      "trialEndsAt" = CURRENT_TIMESTAMP + INTERVAL '10 days',
      "graceEndsAt" = NULL,
      "cancelAtPeriodEnd" = false,
      "cancelledAt" = NULL,
      "suspendedAt" = NULL,
      "suspensionReason" = NULL,
      "updatedAt" = CURRENT_TIMESTAMP
  FROM public."SaasPlan" AS plan
  WHERE subscription."planId" = plan."id"
    AND plan."code" = 'FREE'
    AND subscription."status" = 'EXPIRED'::public."SubscriptionStatus"
    AND subscription."trialStartedAt" IS NULL
    AND subscription."trialEndsAt" IS NULL
    AND subscription."currentPeriodStart" IS NULL
    AND subscription."currentPeriodEnd" IS NULL
  RETURNING subscription."id", subscription."tenantId", subscription."trialStartedAt", subscription."trialEndsAt"
)
INSERT INTO public."SubscriptionEvent" (
  "id",
  "tenantId",
  "subscriptionId",
  "eventType",
  "previousStatus",
  "newStatus",
  "metadata",
  "reason",
  "idempotencyKey",
  "createdAt"
)
SELECT
  gen_random_uuid(),
  eligible."tenantId",
  eligible."id",
  'FREE_TRANSITION_ACCESS_GRANTED',
  'EXPIRED'::public."SubscriptionStatus",
  'TRIAL'::public."SubscriptionStatus",
  jsonb_build_object(
    'transitionDays', 10,
    'transitionType', 'HISTORICAL_FREE_RETIREMENT',
    'trialStartedAt', eligible."trialStartedAt",
    'trialEndsAt', eligible."trialEndsAt"
  ),
  'One-time 10-day transition access granted after retirement of the historical permanent FREE plan',
  'historical-free-transition-10-day-20260824',
  CURRENT_TIMESTAMP
FROM eligible
ON CONFLICT ("tenantId", "idempotencyKey") DO NOTHING;
