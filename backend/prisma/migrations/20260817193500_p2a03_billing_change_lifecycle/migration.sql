-- P2A-03 billing lifecycle hardening.
-- Additive compatibility migration: preserve the original SubscriptionChangeRequest
-- columns while adding the runtime fields used by the self-serve plan-change state machine.

ALTER TABLE billing."SubscriptionChangeRequest"
  ADD COLUMN IF NOT EXISTS "fromPriceVersionId" UUID,
  ADD COLUMN IF NOT EXISTS "requestedEffectiveAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "requiresNewMandate" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "metadata" JSONB;

-- The original P2A-03 migration required preview/effectiveAt/idempotencyKey on every row.
-- The hardened runtime stores authoritative request details in explicit columns + metadata.
-- Keep the legacy columns for backward readability, but do not let them block the new state machine.
ALTER TABLE billing."SubscriptionChangeRequest"
  ALTER COLUMN "effectiveAt" DROP NOT NULL,
  ALTER COLUMN "preview" DROP NOT NULL,
  ALTER COLUMN "idempotencyKey" DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'SubscriptionChangeRequest_fromPriceVersionId_fkey'
  ) THEN
    ALTER TABLE billing."SubscriptionChangeRequest"
      ADD CONSTRAINT "SubscriptionChangeRequest_fromPriceVersionId_fkey"
      FOREIGN KEY ("fromPriceVersionId") REFERENCES billing."SaasPriceVersion"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE billing."SubscriptionChangeRequest"
  DROP CONSTRAINT IF EXISTS "SubscriptionChangeRequest_status_check";

ALTER TABLE billing."SubscriptionChangeRequest"
  ADD CONSTRAINT "SubscriptionChangeRequest_status_check"
  CHECK ("status" IN (
    'PREVIEWED',
    'PENDING_PAYMENT',
    'PENDING',
    'PROVIDER_PENDING',
    'AWAITING_AUTH',
    'SCHEDULED',
    'COMPLETED',
    'CANCELLED',
    'FAILED'
  ));

CREATE INDEX IF NOT EXISTS "SubscriptionChangeRequest_open_change_idx"
  ON billing."SubscriptionChangeRequest"("tenantId", "subscriptionId", "status", "createdAt" DESC);
