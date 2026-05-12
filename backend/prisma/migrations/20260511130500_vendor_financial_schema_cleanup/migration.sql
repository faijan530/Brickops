DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'VendorLedgerEntryType') THEN
    CREATE TYPE "VendorLedgerEntryType" AS ENUM ('PURCHASE', 'PAYMENT', 'ADJUSTMENT');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'VendorPaymentMethod') THEN
    CREATE TYPE "VendorPaymentMethod" AS ENUM ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE');
  END IF;
END $$;

-- Ensure canonical columns exist
ALTER TABLE "VendorLedger" ADD COLUMN IF NOT EXISTS "entryType" "VendorLedgerEntryType";
ALTER TABLE "VendorLedger" ADD COLUMN IF NOT EXISTS "debit" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "VendorLedger" ADD COLUMN IF NOT EXISTS "credit" DECIMAL(14,2) NOT NULL DEFAULT 0;

ALTER TABLE "VendorPayment" ADD COLUMN IF NOT EXISTS "paymentDate" TIMESTAMP(3);
ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "currentOutstanding" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "lastPaymentDate" TIMESTAMP(3);
ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "lastPurchaseDate" TIMESTAMP(3);

-- Backfill canonical columns from legacy data
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='VendorLedger' AND column_name='debitAmount') THEN
    UPDATE "VendorLedger"
    SET "debit" = COALESCE("debit", 0) + COALESCE("debitAmount", 0)
    WHERE "debit" = 0;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='VendorLedger' AND column_name='creditAmount') THEN
    UPDATE "VendorLedger"
    SET "credit" = COALESCE("credit", 0) + COALESCE("creditAmount", 0)
    WHERE "credit" = 0;
  END IF;
END $$;

UPDATE "VendorLedger"
SET "entryType" = CASE
  WHEN COALESCE("debit", 0) > 0 THEN 'PURCHASE'::"VendorLedgerEntryType"
  WHEN COALESCE("credit", 0) > 0 THEN 'PAYMENT'::"VendorLedgerEntryType"
  ELSE 'ADJUSTMENT'::"VendorLedgerEntryType"
END
WHERE "entryType" IS NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='VendorPayment' AND column_name='paidAt') THEN
    UPDATE "VendorPayment" SET "paymentDate" = COALESCE("paymentDate", "paidAt", "createdAt");
  ELSE
    UPDATE "VendorPayment" SET "paymentDate" = COALESCE("paymentDate", "createdAt");
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='VendorAccountSummary' AND column_name='pendingBalance') THEN
    UPDATE "VendorAccountSummary" SET "currentOutstanding" = COALESCE("currentOutstanding", "pendingBalance", 0);
  ELSE
    UPDATE "VendorAccountSummary" SET "currentOutstanding" = COALESCE("currentOutstanding", 0);
  END IF;
END $$;

-- Make canonical fields non-null where required
ALTER TABLE "VendorPayment" ALTER COLUMN "paymentDate" SET NOT NULL;
ALTER TABLE "VendorLedger" ALTER COLUMN "entryType" SET NOT NULL;

-- Drop only duplicated legacy columns (safe replacements exist)
ALTER TABLE "VendorAccountSummary" DROP COLUMN IF EXISTS "pendingBalance";
ALTER TABLE "VendorPayment" DROP COLUMN IF EXISTS "paidAt";
ALTER TABLE "VendorLedger" DROP COLUMN IF EXISTS "debitAmount";
ALTER TABLE "VendorLedger" DROP COLUMN IF EXISTS "creditAmount";
ALTER TABLE "VendorLedger" DROP COLUMN IF EXISTS "ledgerType";

-- Keep performance indexes present
CREATE INDEX IF NOT EXISTS "VendorLedger_tenantId_vendorId_createdAt_idx" ON "VendorLedger"("tenantId", "vendorId", "createdAt");
CREATE INDEX IF NOT EXISTS "VendorPayment_tenantId_vendorId_paymentDate_idx" ON "VendorPayment"("tenantId", "vendorId", "paymentDate");
CREATE INDEX IF NOT EXISTS "VendorAccountSummary_tenantId_currentOutstanding_idx" ON "VendorAccountSummary"("tenantId", "currentOutstanding");
