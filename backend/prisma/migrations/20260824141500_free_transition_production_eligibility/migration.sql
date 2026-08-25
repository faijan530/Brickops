-- Corrective migration for the historical FREE 10-day transition.
--
-- The original FREE signup stored currentPeriodStart at registration time. The first
-- transition migration was intentionally conservative and required currentPeriodStart
-- to be NULL, which excluded real production FREE subscriptions.
--
-- Safety properties:
-- - FREE remains inactive and non-public.
-- - Only subscriptions that are still on FREE and effectively stored as EXPIRED are eligible.
-- - A tenant that already received FREE_TRANSITION_ACCESS_GRANTED is never reset/re-granted.
-- - Historical lifecycle timestamps do not determine eligibility; no business/plant/data rows are touched.
-- - Existing paid plans, paid trials, active paid subscriptions and cancelled paid subscriptions are untouched.

UPDATE public."SaasPlan"
SET "isPublic" = false,
    "status" = 'INACTIVE'::public."EntityStatus",
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "code" = 'FREE'
  AND ("isPublic" <> false OR "status" <> 'INACTIVE'::public."EntityStatus");

WITH candidates AS (
  SELECT
    subscription."id",
    subscription."tenantId"
  FROM public."TenantSubscription" AS subscription
  JOIN public."SaasPlan" AS plan
    ON subscription."planId" = plan."id"
  WHERE plan."code" = 'FREE'
    AND subscription."status" = 'EXPIRED'::public."SubscriptionStatus"
    AND NOT EXISTS (
      SELECT 1
      FROM public."SubscriptionEvent" AS event
      WHERE event."tenantId" = subscription."tenantId"
        AND event."subscriptionId" = subscription."id"
        AND event."eventType" = 'FREE_TRANSITION_ACCESS_GRANTED'
    )
), transitioned AS (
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
  FROM candidates
  WHERE subscription."id" = candidates."id"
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
  transitioned."tenantId",
  transitioned."id",
  'FREE_TRANSITION_ACCESS_GRANTED',
  'EXPIRED'::public."SubscriptionStatus",
  'TRIAL'::public."SubscriptionStatus",
  jsonb_build_object(
    'transitionDays', 10,
    'transitionType', 'HISTORICAL_FREE_RETIREMENT',
    'correctiveEligibility', true,
    'trialStartedAt', transitioned."trialStartedAt",
    'trialEndsAt', transitioned."trialEndsAt"
  ),
  'One-time 10-day transition access granted after retirement of the historical permanent FREE plan',
  'historical-free-transition-10-day-20260824',
  CURRENT_TIMESTAMP
FROM transitioned
ON CONFLICT ("tenantId", "idempotencyKey") DO NOTHING;
