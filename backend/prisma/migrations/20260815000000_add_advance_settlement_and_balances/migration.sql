-- CreateEnum
CREATE TYPE "PaymentPurpose" AS ENUM ('AUTO', 'ADVANCE');

-- CreateEnum
CREATE TYPE "AdvanceSettlementStatus" AS ENUM ('ACTIVE', 'REVERSED');

-- CreateEnum
CREATE TYPE "AdvanceSettlementType" AS ENUM ('VENDOR_PURCHASE', 'CUSTOMER_SALE');

-- AlterEnum
ALTER TYPE "VendorLedgerEntryType" ADD VALUE 'ADVANCE_APPLIED';
ALTER TYPE "VendorLedgerEntryType" ADD VALUE 'ADVANCE_REVERSAL';

-- AlterEnum
ALTER TYPE "CustomerLedgerEntryType" ADD VALUE 'ADVANCE_APPLIED';
ALTER TYPE "CustomerLedgerEntryType" ADD VALUE 'ADVANCE_REVERSAL';

-- AlterTable
ALTER TABLE "CustomerAccountSummary" ADD COLUMN IF NOT EXISTS "availableAdvance" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "CustomerPayment" ADD COLUMN IF NOT EXISTS "purpose" "PaymentPurpose" NOT NULL DEFAULT 'AUTO',
ADD COLUMN IF NOT EXISTS "appliedToOutstanding" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "advanceCreated" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "MaterialPurchase" ADD COLUMN IF NOT EXISTS "advanceApplied" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN IF NOT EXISTS "advanceApplied" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "availableAdvance" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "VendorPayment" ADD COLUMN IF NOT EXISTS "purpose" "PaymentPurpose" NOT NULL DEFAULT 'AUTO',
ADD COLUMN IF NOT EXISTS "appliedToOutstanding" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "advanceCreated" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE IF NOT EXISTS "AdvanceSettlement" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenantId" UUID NOT NULL,
    "settlementType" "AdvanceSettlementType" NOT NULL,
    "vendorId" UUID,
    "purchaseId" UUID,
    "vendorPaymentId" UUID,
    "customerId" UUID,
    "saleId" UUID,
    "customerPaymentId" UUID,
    "amount" DECIMAL(14,2) NOT NULL,
    "transactionDate" TIMESTAMP(3) NOT NULL,
    "status" "AdvanceSettlementStatus" NOT NULL DEFAULT 'ACTIVE',
    "reversedAt" TIMESTAMP(3),
    "reversedBy" UUID,
    "reversalReason" TEXT,
    "idempotencyKey" TEXT,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdvanceSettlement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "AdvanceSettlement_tenantId_idempotencyKey_key" ON "AdvanceSettlement"("tenantId", "idempotencyKey");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AdvanceSettlement_tenantId_vendorId_status_idx" ON "AdvanceSettlement"("tenantId", "vendorId", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AdvanceSettlement_tenantId_customerId_status_idx" ON "AdvanceSettlement"("tenantId", "customerId", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AdvanceSettlement_tenantId_purchaseId_idx" ON "AdvanceSettlement"("tenantId", "purchaseId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AdvanceSettlement_tenantId_saleId_idx" ON "AdvanceSettlement"("tenantId", "saleId");

-- AddForeignKey
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AdvanceSettlement_tenantId_fkey') THEN
        ALTER TABLE "AdvanceSettlement" ADD CONSTRAINT "AdvanceSettlement_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AdvanceSettlement_vendorId_fkey') THEN
        ALTER TABLE "AdvanceSettlement" ADD CONSTRAINT "AdvanceSettlement_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AdvanceSettlement_purchaseId_fkey') THEN
        ALTER TABLE "AdvanceSettlement" ADD CONSTRAINT "AdvanceSettlement_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "MaterialPurchase"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AdvanceSettlement_vendorPaymentId_fkey') THEN
        ALTER TABLE "AdvanceSettlement" ADD CONSTRAINT "AdvanceSettlement_vendorPaymentId_fkey" FOREIGN KEY ("vendorPaymentId") REFERENCES "VendorPayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AdvanceSettlement_customerId_fkey') THEN
        ALTER TABLE "AdvanceSettlement" ADD CONSTRAINT "AdvanceSettlement_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AdvanceSettlement_saleId_fkey') THEN
        ALTER TABLE "AdvanceSettlement" ADD CONSTRAINT "AdvanceSettlement_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AdvanceSettlement_customerPaymentId_fkey') THEN
        ALTER TABLE "AdvanceSettlement" ADD CONSTRAINT "AdvanceSettlement_customerPaymentId_fkey" FOREIGN KEY ("customerPaymentId") REFERENCES "CustomerPayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
