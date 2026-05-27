-- Remove dispatch/delivery workflow from Module 5 and simplify sale lifecycle.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'FinishedGoodsStock'
  ) THEN
    ALTER TABLE "FinishedGoodsStock"
      DROP CONSTRAINT IF EXISTS "FinishedGoodsStock_available_quantity_non_negative";
    ALTER TABLE "FinishedGoodsStock"
      ADD CONSTRAINT "FinishedGoodsStock_available_quantity_non_negative"
      CHECK ("availableQuantity" >= 0);
  END IF;
END $$;

DROP TABLE IF EXISTS "Delivery";
DROP TABLE IF EXISTS "Dispatch";

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'DispatchStatus') THEN
    DROP TYPE "DispatchStatus";
  END IF;
END $$;

ALTER TABLE "Sale" DROP COLUMN IF EXISTS "deliveryDate";

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SalesStatus') THEN
    ALTER TYPE "SalesStatus" RENAME TO "SalesStatus_old";
    CREATE TYPE "SalesStatus" AS ENUM ('COMPLETED', 'CANCELLED');
    ALTER TABLE "Sale" ALTER COLUMN "salesStatus" DROP DEFAULT;
    ALTER TABLE "Sale"
      ALTER COLUMN "salesStatus" TYPE "SalesStatus"
      USING CASE
        WHEN "salesStatus"::text = 'CANCELLED' THEN 'CANCELLED'::"SalesStatus"
        ELSE 'COMPLETED'::"SalesStatus"
      END;
    ALTER TABLE "Sale" ALTER COLUMN "salesStatus" SET DEFAULT 'COMPLETED';
    DROP TYPE "SalesStatus_old";
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SalesLedgerType') THEN
    ALTER TYPE "SalesLedgerType" RENAME TO "SalesLedgerType_old";
    CREATE TYPE "SalesLedgerType" AS ENUM ('SALE_CREATED', 'STOCK_DEDUCTED', 'INVOICE_GENERATED', 'STATUS_CHANGED');
    ALTER TABLE "SalesLedger"
      ALTER COLUMN "ledgerType" TYPE "SalesLedgerType"
      USING CASE
        WHEN "ledgerType"::text IN ('DISPATCH_CREATED', 'DELIVERY_CONFIRMED') THEN 'STATUS_CHANGED'::"SalesLedgerType"
        ELSE "ledgerType"::text::"SalesLedgerType"
      END;
    DROP TYPE "SalesLedgerType_old";
  END IF;
END $$;
