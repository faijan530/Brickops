-- Reconcile historical migration gaps with current Prisma schema.

CREATE TABLE IF NOT EXISTS "FinishedGoodsStock" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "brickSizeId" UUID NOT NULL,
  "availableQuantity" DECIMAL(14,0) NOT NULL DEFAULT 0,
  "damagedQuantity" DECIMAL(14,0) NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FinishedGoodsStock_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "FinishedGoodsStock_tenantId_plantId_brickSizeId_key"
  ON "FinishedGoodsStock"("tenantId", "plantId", "brickSizeId");
CREATE INDEX IF NOT EXISTS "FinishedGoodsStock_tenantId_plantId_availableQuantity_idx"
  ON "FinishedGoodsStock"("tenantId", "plantId", "availableQuantity");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FinishedGoodsStock_tenantId_fkey') THEN
    ALTER TABLE "FinishedGoodsStock"
      ADD CONSTRAINT "FinishedGoodsStock_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FinishedGoodsStock_plantId_fkey') THEN
    ALTER TABLE "FinishedGoodsStock"
      ADD CONSTRAINT "FinishedGoodsStock_plantId_fkey"
      FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FinishedGoodsStock_brickSizeId_fkey') THEN
    ALTER TABLE "FinishedGoodsStock"
      ADD CONSTRAINT "FinishedGoodsStock_brickSizeId_fkey"
      FOREIGN KEY ("brickSizeId") REFERENCES "BrickSize"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "VendorLedger" ADD COLUMN IF NOT EXISTS "createdBy" UUID;

DO $$
DECLARE
  fallback_user UUID;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'VendorLedger' AND column_name = 'createdBy'
  ) THEN
    SELECT "id" INTO fallback_user
    FROM "User"
    ORDER BY "createdAt" ASC
    LIMIT 1;

    IF fallback_user IS NOT NULL THEN
      UPDATE "VendorLedger"
      SET "createdBy" = fallback_user
      WHERE "createdBy" IS NULL;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VendorLedger_createdBy_fkey') THEN
      ALTER TABLE "VendorLedger"
        ADD CONSTRAINT "VendorLedger_createdBy_fkey"
        FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "VendorLedger_tenantId_vendorId_createdAt_idx" ON "VendorLedger"("tenantId", "vendorId", "createdAt");
CREATE INDEX IF NOT EXISTS "VendorLedger_tenantId_createdAt_idx" ON "VendorLedger"("tenantId", "createdAt");
