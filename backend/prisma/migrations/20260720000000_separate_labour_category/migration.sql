-- Safe Idempotent Migration: Labour System & LabourCategory

-- 0. Create Enum Types if not exists
DO $$ BEGIN
  CREATE TYPE "LabourEntryMode" AS ENUM ('DAY_WISE', 'CUSTOM_WORK');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "LabourWorkType" AS ENUM ('FULL_DAY', 'HALF_DAY', 'QUARTER_DAY', 'CUSTOM');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "LabourLedgerEntryType" AS ENUM ('OPENING_BALANCE', 'WORK', 'PAYMENT', 'WORK_REVERSAL', 'PAYMENT_REVERSAL', 'ADJUSTMENT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "LabourWorkStatus" AS ENUM ('ACTIVE', 'REVERSED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "LabourPaymentStatus" AS ENUM ('ACTIVE', 'REVERSED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 1. Create LabourCategory table
CREATE TABLE IF NOT EXISTS "LabourCategory" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "LabourCategory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LabourCategory_tenantId_name_key" ON "LabourCategory"("tenantId", "name");
CREATE INDEX IF NOT EXISTS "LabourCategory_tenantId_status_idx" ON "LabourCategory"("tenantId", "status");

-- 2. Create Labour master table
CREATE TABLE IF NOT EXISTS "Labour" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "plantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "mobile" TEXT,
    "defaultCategoryId" UUID,
    "defaultLabourCategoryId" UUID,
    "defaultDailyRate" DECIMAL(14,2),
    "openingBalance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "joiningDate" TIMESTAMP(3),
    "address" TEXT,
    "remarks" TEXT,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Labour_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Labour" ADD COLUMN IF NOT EXISTS "defaultLabourCategoryId" UUID;
CREATE INDEX IF NOT EXISTS "Labour_tenantId_plantId_status_idx" ON "Labour"("tenantId", "plantId", "status");
CREATE INDEX IF NOT EXISTS "Labour_tenantId_name_idx" ON "Labour"("tenantId", "name");
CREATE INDEX IF NOT EXISTS "Labour_tenantId_mobile_idx" ON "Labour"("tenantId", "mobile");

-- 3. Create LabourWorkEntry table
CREATE TABLE IF NOT EXISTS "LabourWorkEntry" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "plantId" UUID NOT NULL,
    "labourId" UUID NOT NULL,
    "workDate" TIMESTAMP(3) NOT NULL,
    "categoryId" UUID,
    "labourCategoryId" UUID,
    "entryMode" "LabourEntryMode" NOT NULL DEFAULT 'DAY_WISE',
    "workType" "LabourWorkType" NOT NULL DEFAULT 'FULL_DAY',
    "rate" DECIMAL(14,2) NOT NULL,
    "calculatedAmount" DECIMAL(14,2) NOT NULL,
    "finalAmount" DECIMAL(14,2) NOT NULL,
    "remarks" TEXT,
    "status" "LabourWorkStatus" NOT NULL DEFAULT 'ACTIVE',
    "idempotencyKey" TEXT,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabourWorkEntry_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "LabourWorkEntry" ADD COLUMN IF NOT EXISTS "labourCategoryId" UUID;
CREATE UNIQUE INDEX IF NOT EXISTS "LabourWorkEntry_tenantId_idempotencyKey_key" ON "LabourWorkEntry"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "LabourWorkEntry_tenantId_plantId_workDate_idx" ON "LabourWorkEntry"("tenantId", "plantId", "workDate");
CREATE INDEX IF NOT EXISTS "LabourWorkEntry_tenantId_labourId_workDate_idx" ON "LabourWorkEntry"("tenantId", "labourId", "workDate");
CREATE INDEX IF NOT EXISTS "LabourWorkEntry_tenantId_categoryId_workDate_idx" ON "LabourWorkEntry"("tenantId", "categoryId", "workDate");
CREATE INDEX IF NOT EXISTS "LabourWorkEntry_tenantId_labourCategoryId_workDate_idx" ON "LabourWorkEntry"("tenantId", "labourCategoryId", "workDate");

-- 4. Create LabourPayment table
CREATE TABLE IF NOT EXISTS "LabourPayment" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "plantId" UUID NOT NULL,
    "labourId" UUID NOT NULL,
    "paymentDate" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "paymentMethod" "ExpensePaymentMethod" NOT NULL,
    "cashierId" UUID,
    "remarks" TEXT,
    "status" "LabourPaymentStatus" NOT NULL DEFAULT 'ACTIVE',
    "reversalOfPaymentId" UUID,
    "idempotencyKey" TEXT,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabourPayment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LabourPayment_tenantId_idempotencyKey_key" ON "LabourPayment"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "LabourPayment_tenantId_plantId_paymentDate_idx" ON "LabourPayment"("tenantId", "plantId", "paymentDate");
CREATE INDEX IF NOT EXISTS "LabourPayment_tenantId_labourId_paymentDate_idx" ON "LabourPayment"("tenantId", "labourId", "paymentDate");
CREATE INDEX IF NOT EXISTS "LabourPayment_tenantId_cashierId_paymentDate_idx" ON "LabourPayment"("tenantId", "cashierId", "paymentDate");

-- 5. Create LabourLedger table
CREATE TABLE IF NOT EXISTS "LabourLedger" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "plantId" UUID NOT NULL,
    "labourId" UUID NOT NULL,
    "entryType" "LabourLedgerEntryType" NOT NULL,
    "referenceType" TEXT NOT NULL,
    "referenceId" UUID,
    "workAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "balanceAfter" DECIMAL(14,2) NOT NULL,
    "transactionDate" TIMESTAMP(3) NOT NULL,
    "remarks" TEXT,
    "reversalOfLedgerId" UUID,
    "idempotencyKey" TEXT,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabourLedger_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LabourLedger_tenantId_idempotencyKey_key" ON "LabourLedger"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "LabourLedger_tenantId_plantId_transactionDate_idx" ON "LabourLedger"("tenantId", "plantId", "transactionDate");
CREATE INDEX IF NOT EXISTS "LabourLedger_tenantId_labourId_createdAt_idx" ON "LabourLedger"("tenantId", "labourId", "createdAt");
CREATE INDEX IF NOT EXISTS "LabourLedger_tenantId_labourId_transactionDate_idx" ON "LabourLedger"("tenantId", "labourId", "transactionDate");
CREATE INDEX IF NOT EXISTS "LabourLedger_tenantId_referenceType_referenceId_idx" ON "LabourLedger"("tenantId", "referenceType", "referenceId");

-- 6. Create LabourAccountSummary table
CREATE TABLE IF NOT EXISTS "LabourAccountSummary" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "plantId" UUID NOT NULL,
    "labourId" UUID NOT NULL,
    "openingBalance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalWorkAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalPaidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "currentOutstanding" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lastWorkDate" TIMESTAMP(3),
    "lastPaymentDate" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabourAccountSummary_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LabourAccountSummary_labourId_key" ON "LabourAccountSummary"("labourId");
CREATE INDEX IF NOT EXISTS "LabourAccountSummary_tenantId_plantId_currentOutstanding_idx" ON "LabourAccountSummary"("tenantId", "plantId", "currentOutstanding");
CREATE INDEX IF NOT EXISTS "LabourAccountSummary_tenantId_updatedAt_idx" ON "LabourAccountSummary"("tenantId", "updatedAt");

-- Foreign Keys (Safely added inside PL/pgSQL block)
DO $$
BEGIN
  -- LabourCategory FKs
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourCategory_tenantId_fkey') THEN
    ALTER TABLE "LabourCategory" ADD CONSTRAINT "LabourCategory_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourCategory_createdBy_fkey') THEN
    ALTER TABLE "LabourCategory" ADD CONSTRAINT "LabourCategory_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  -- Labour FKs
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Labour_tenantId_fkey') THEN
    ALTER TABLE "Labour" ADD CONSTRAINT "Labour_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Labour_plantId_fkey') THEN
    ALTER TABLE "Labour" ADD CONSTRAINT "Labour_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Labour_defaultCategoryId_fkey') THEN
    ALTER TABLE "Labour" ADD CONSTRAINT "Labour_defaultCategoryId_fkey" FOREIGN KEY ("defaultCategoryId") REFERENCES "ExpenseCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Labour_defaultLabourCategoryId_fkey') THEN
    ALTER TABLE "Labour" ADD CONSTRAINT "Labour_defaultLabourCategoryId_fkey" FOREIGN KEY ("defaultLabourCategoryId") REFERENCES "LabourCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Labour_createdBy_fkey') THEN
    ALTER TABLE "Labour" ADD CONSTRAINT "Labour_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  -- LabourWorkEntry FKs
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourWorkEntry_tenantId_fkey') THEN
    ALTER TABLE "LabourWorkEntry" ADD CONSTRAINT "LabourWorkEntry_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourWorkEntry_plantId_fkey') THEN
    ALTER TABLE "LabourWorkEntry" ADD CONSTRAINT "LabourWorkEntry_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourWorkEntry_labourId_fkey') THEN
    ALTER TABLE "LabourWorkEntry" ADD CONSTRAINT "LabourWorkEntry_labourId_fkey" FOREIGN KEY ("labourId") REFERENCES "Labour"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourWorkEntry_categoryId_fkey') THEN
    ALTER TABLE "LabourWorkEntry" ADD CONSTRAINT "LabourWorkEntry_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourWorkEntry_labourCategoryId_fkey') THEN
    ALTER TABLE "LabourWorkEntry" ADD CONSTRAINT "LabourWorkEntry_labourCategoryId_fkey" FOREIGN KEY ("labourCategoryId") REFERENCES "LabourCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourWorkEntry_createdBy_fkey') THEN
    ALTER TABLE "LabourWorkEntry" ADD CONSTRAINT "LabourWorkEntry_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  -- LabourPayment FKs
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourPayment_tenantId_fkey') THEN
    ALTER TABLE "LabourPayment" ADD CONSTRAINT "LabourPayment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourPayment_plantId_fkey') THEN
    ALTER TABLE "LabourPayment" ADD CONSTRAINT "LabourPayment_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourPayment_labourId_fkey') THEN
    ALTER TABLE "LabourPayment" ADD CONSTRAINT "LabourPayment_labourId_fkey" FOREIGN KEY ("labourId") REFERENCES "Labour"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourPayment_cashierId_fkey') THEN
    ALTER TABLE "LabourPayment" ADD CONSTRAINT "LabourPayment_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "Cashier"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourPayment_createdBy_fkey') THEN
    ALTER TABLE "LabourPayment" ADD CONSTRAINT "LabourPayment_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourPayment_reversalOfPaymentId_fkey') THEN
    ALTER TABLE "LabourPayment" ADD CONSTRAINT "LabourPayment_reversalOfPaymentId_fkey" FOREIGN KEY ("reversalOfPaymentId") REFERENCES "LabourPayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  -- LabourLedger FKs
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourLedger_tenantId_fkey') THEN
    ALTER TABLE "LabourLedger" ADD CONSTRAINT "LabourLedger_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourLedger_plantId_fkey') THEN
    ALTER TABLE "LabourLedger" ADD CONSTRAINT "LabourLedger_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourLedger_labourId_fkey') THEN
    ALTER TABLE "LabourLedger" ADD CONSTRAINT "LabourLedger_labourId_fkey" FOREIGN KEY ("labourId") REFERENCES "Labour"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourLedger_createdBy_fkey') THEN
    ALTER TABLE "LabourLedger" ADD CONSTRAINT "LabourLedger_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourLedger_reversalOfLedgerId_fkey') THEN
    ALTER TABLE "LabourLedger" ADD CONSTRAINT "LabourLedger_reversalOfLedgerId_fkey" FOREIGN KEY ("reversalOfLedgerId") REFERENCES "LabourLedger"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  -- LabourAccountSummary FKs
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourAccountSummary_tenantId_fkey') THEN
    ALTER TABLE "LabourAccountSummary" ADD CONSTRAINT "LabourAccountSummary_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourAccountSummary_plantId_fkey') THEN
    ALTER TABLE "LabourAccountSummary" ADD CONSTRAINT "LabourAccountSummary_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourAccountSummary_labourId_fkey') THEN
    ALTER TABLE "LabourAccountSummary" ADD CONSTRAINT "LabourAccountSummary_labourId_fkey" FOREIGN KEY ("labourId") REFERENCES "Labour"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
