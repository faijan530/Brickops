-- P2A-E11 GST V2: optional invoice address snapshots.
-- Additive only. Existing customer address/state remains the fallback.
ALTER TABLE "Customer"
  ADD COLUMN IF NOT EXISTS "billingAddress" TEXT,
  ADD COLUMN IF NOT EXISTS "shippingAddress" TEXT;

COMMENT ON COLUMN "Customer"."billingAddress" IS 'Optional GST billing address; Customer.address remains fallback.';
COMMENT ON COLUMN "Customer"."shippingAddress" IS 'Optional delivery/shipping address snapshot source; Customer.address remains fallback.';
