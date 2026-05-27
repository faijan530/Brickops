DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'InventoryReferenceType') THEN
    CREATE TYPE "InventoryReferenceType" AS ENUM ('PURCHASE', 'ADJUSTMENT', 'PRODUCTION', 'PAYMENT');
  END IF;
END
$$;

ALTER TABLE "VendorLedger"
  ADD COLUMN IF NOT EXISTS "referenceType" "InventoryReferenceType";

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'VendorLedger'
      AND column_name = 'referenceType'
      AND udt_name <> 'InventoryReferenceType'
  ) THEN
    ALTER TABLE "VendorLedger"
      ALTER COLUMN "referenceType" DROP DEFAULT;
    ALTER TABLE "VendorLedger"
      ALTER COLUMN "referenceType" TYPE "InventoryReferenceType"
      USING (
        CASE
          WHEN "referenceType"::text = 'PURCHASE' THEN 'PURCHASE'::"InventoryReferenceType"
          WHEN "referenceType"::text = 'PAYMENT' THEN 'PAYMENT'::"InventoryReferenceType"
          WHEN "referenceType"::text = 'PRODUCTION' THEN 'PRODUCTION'::"InventoryReferenceType"
          ELSE 'ADJUSTMENT'::"InventoryReferenceType"
        END
      );
  END IF;
END
$$;

UPDATE "VendorLedger"
SET "referenceType" = CASE
  WHEN "entryType"::text = 'PURCHASE' THEN 'PURCHASE'::"InventoryReferenceType"
  WHEN "entryType"::text = 'PAYMENT' THEN 'PAYMENT'::"InventoryReferenceType"
  ELSE 'ADJUSTMENT'::"InventoryReferenceType"
END
WHERE "referenceType" IS NULL;

ALTER TABLE "VendorLedger"
  ALTER COLUMN "referenceType" SET NOT NULL;
