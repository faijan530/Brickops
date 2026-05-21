ALTER TABLE "Sale"
  ADD COLUMN IF NOT EXISTS "transportCharge" DECIMAL(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "taxableAmount" DECIMAL(14,2),
  ADD COLUMN IF NOT EXISTS "transportNotes" TEXT;

UPDATE "Sale"
SET "taxableAmount" = COALESCE("subtotalAmount", 0) + COALESCE("transportCharge", 0)
WHERE "taxableAmount" IS NULL;

ALTER TABLE "Sale"
  ALTER COLUMN "taxableAmount" SET NOT NULL;

ALTER TABLE "InvoiceSnapshot"
  ADD COLUMN IF NOT EXISTS "transportCharge" DECIMAL(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "taxableAmount" DECIMAL(14,2),
  ADD COLUMN IF NOT EXISTS "transportNotes" TEXT;

UPDATE "InvoiceSnapshot"
SET "taxableAmount" = COALESCE("subtotalAmount", 0) + COALESCE("transportCharge", 0)
WHERE "taxableAmount" IS NULL;

ALTER TABLE "InvoiceSnapshot"
  ALTER COLUMN "taxableAmount" SET NOT NULL;
