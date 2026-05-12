DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'VendorLedgerEntryType') THEN
    CREATE TYPE "VendorLedgerEntryType" AS ENUM ('PURCHASE', 'PAYMENT', 'ADJUSTMENT');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'VendorPaymentMethod') THEN
    CREATE TYPE "VendorPaymentMethod" AS ENUM ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE');
  END IF;
END $$;

-- AlterTable
ALTER TABLE "Vendor" ADD COLUMN IF NOT EXISTS "district" TEXT;
ALTER TABLE "Vendor" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "Vendor" ADD COLUMN IF NOT EXISTS "state" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "VendorLedger" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "vendorId" UUID NOT NULL,
    "referenceType" TEXT,
    "referenceId" UUID,
    "entryType" "VendorLedgerEntryType" NOT NULL,
    "debit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "credit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "balanceAfter" DECIMAL(14,2) NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VendorLedger_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "VendorLedger" ADD COLUMN IF NOT EXISTS "entryType" "VendorLedgerEntryType";
ALTER TABLE "VendorLedger" ADD COLUMN IF NOT EXISTS "debit" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "VendorLedger" ADD COLUMN IF NOT EXISTS "credit" DECIMAL(14,2) NOT NULL DEFAULT 0;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='VendorLedger' AND column_name='debitAmount')
     OR EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='VendorLedger' AND column_name='creditAmount') THEN
    UPDATE "VendorLedger"
    SET "debit" = COALESCE("debit", "debitAmount", 0),
        "credit" = COALESCE("credit", "creditAmount", 0)
    WHERE ("debit" = 0 AND "credit" = 0);
  END IF;
END $$;
UPDATE "VendorLedger"
SET "entryType" = CASE
  WHEN COALESCE("debit", 0) > 0 THEN 'PURCHASE'::"VendorLedgerEntryType"
  WHEN COALESCE("credit", 0) > 0 THEN 'PAYMENT'::"VendorLedgerEntryType"
  ELSE 'ADJUSTMENT'::"VendorLedgerEntryType"
END
WHERE "entryType" IS NULL;

-- CreateTable
CREATE TABLE IF NOT EXISTS "VendorPayment" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "vendorId" UUID NOT NULL,
    "paymentMethod" "VendorPaymentMethod" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "paidByUserId" UUID NOT NULL,
    "paymentDate" TIMESTAMP(3) NOT NULL,
    "idempotencyKey" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VendorPayment_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "VendorPayment" ADD COLUMN IF NOT EXISTS "paymentDate" TIMESTAMP(3);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='VendorPayment' AND column_name='paidAt') THEN
    UPDATE "VendorPayment" SET "paymentDate" = COALESCE("paymentDate", "paidAt");
  END IF;
END $$;
ALTER TABLE "VendorPayment" ALTER COLUMN "paymentDate" SET NOT NULL;

-- CreateTable
CREATE TABLE IF NOT EXISTS "VendorAccountSummary" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "vendorId" UUID NOT NULL,
    "totalPurchase" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalPaid" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "currentOutstanding" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lastPaymentDate" TIMESTAMP(3),
    "lastPurchaseDate" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "VendorAccountSummary_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "currentOutstanding" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "lastPaymentDate" TIMESTAMP(3);
ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "lastPurchaseDate" TIMESTAMP(3);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='VendorAccountSummary' AND column_name='pendingBalance') THEN
    UPDATE "VendorAccountSummary" SET "currentOutstanding" = COALESCE("pendingBalance", 0) WHERE "currentOutstanding" = 0;
  END IF;
END $$;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "VendorLedger_tenantId_vendorId_createdAt_idx" ON "VendorLedger"("tenantId", "vendorId", "createdAt");
CREATE INDEX IF NOT EXISTS "VendorLedger_tenantId_createdAt_idx" ON "VendorLedger"("tenantId", "createdAt");
CREATE INDEX IF NOT EXISTS "VendorPayment_tenantId_vendorId_paymentDate_idx" ON "VendorPayment"("tenantId", "vendorId", "paymentDate");
CREATE INDEX IF NOT EXISTS "VendorPayment_tenantId_createdAt_idx" ON "VendorPayment"("tenantId", "createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "VendorPayment_tenantId_idempotencyKey_key" ON "VendorPayment"("tenantId", "idempotencyKey");
CREATE UNIQUE INDEX IF NOT EXISTS "VendorAccountSummary_vendorId_key" ON "VendorAccountSummary"("vendorId");
CREATE INDEX IF NOT EXISTS "VendorAccountSummary_tenantId_currentOutstanding_idx" ON "VendorAccountSummary"("tenantId", "currentOutstanding");
CREATE INDEX IF NOT EXISTS "VendorAccountSummary_tenantId_updatedAt_idx" ON "VendorAccountSummary"("tenantId", "updatedAt");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VendorLedger_tenantId_fkey') THEN
    ALTER TABLE "VendorLedger" ADD CONSTRAINT "VendorLedger_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VendorLedger_vendorId_fkey') THEN
    ALTER TABLE "VendorLedger" ADD CONSTRAINT "VendorLedger_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VendorPayment_tenantId_fkey') THEN
    ALTER TABLE "VendorPayment" ADD CONSTRAINT "VendorPayment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VendorPayment_vendorId_fkey') THEN
    ALTER TABLE "VendorPayment" ADD CONSTRAINT "VendorPayment_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VendorPayment_paidByUserId_fkey') THEN
    ALTER TABLE "VendorPayment" ADD CONSTRAINT "VendorPayment_paidByUserId_fkey" FOREIGN KEY ("paidByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VendorAccountSummary_tenantId_fkey') THEN
    ALTER TABLE "VendorAccountSummary" ADD CONSTRAINT "VendorAccountSummary_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VendorAccountSummary_vendorId_fkey') THEN
    ALTER TABLE "VendorAccountSummary" ADD CONSTRAINT "VendorAccountSummary_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
