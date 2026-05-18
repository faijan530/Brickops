DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'CustomerLedgerEntryType') THEN
    CREATE TYPE "CustomerLedgerEntryType" AS ENUM ('SALE', 'PAYMENT', 'ADJUSTMENT');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'CustomerPaymentMethod') THEN
    CREATE TYPE "CustomerPaymentMethod" AS ENUM ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'CustomerReferenceType') THEN
    CREATE TYPE "CustomerReferenceType" AS ENUM ('SALE', 'ADJUSTMENT', 'PAYMENT');
  END IF;
END $$;

ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "deliveryNotes" TEXT;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "transportNotes" TEXT;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "creditLimit" DECIMAL(14,2);
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "notes" TEXT;

CREATE TABLE IF NOT EXISTS "CustomerLedger" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "createdBy" UUID NOT NULL,
    "referenceType" "CustomerReferenceType" NOT NULL,
    "referenceId" UUID,
    "entryType" "CustomerLedgerEntryType" NOT NULL,
    "debit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "credit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "balanceAfter" DECIMAL(14,2) NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CustomerLedger_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CustomerPayment" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "paymentMethod" "CustomerPaymentMethod" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "receivedByUserId" UUID NOT NULL,
    "paymentDate" TIMESTAMP(3) NOT NULL,
    "idempotencyKey" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CustomerPayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CustomerAccountSummary" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "totalSales" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalReceived" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "currentOutstanding" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lastPaymentDate" TIMESTAMP(3),
    "lastSaleDate" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CustomerAccountSummary_pkey" PRIMARY KEY ("id")
);

WITH duplicate_customers AS (
  SELECT
    id,
    "tenantId",
    name,
    ROW_NUMBER() OVER (
      PARTITION BY "tenantId", LOWER(name)
      ORDER BY "createdAt" ASC, id ASC
    ) AS rn
  FROM "Customer"
)
UPDATE "Customer" c
SET name = CONCAT(c.name, ' #', d.rn)
FROM duplicate_customers d
WHERE c.id = d.id
  AND d.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS "Customer_tenantId_name_key" ON "Customer"("tenantId", "name");
CREATE INDEX IF NOT EXISTS "CustomerLedger_tenantId_customerId_createdAt_idx" ON "CustomerLedger"("tenantId", "customerId", "createdAt");
CREATE INDEX IF NOT EXISTS "CustomerLedger_tenantId_createdAt_idx" ON "CustomerLedger"("tenantId", "createdAt");
CREATE INDEX IF NOT EXISTS "CustomerPayment_tenantId_customerId_paymentDate_idx" ON "CustomerPayment"("tenantId", "customerId", "paymentDate");
CREATE INDEX IF NOT EXISTS "CustomerPayment_tenantId_createdAt_idx" ON "CustomerPayment"("tenantId", "createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "CustomerPayment_tenantId_idempotencyKey_key" ON "CustomerPayment"("tenantId", "idempotencyKey");
CREATE UNIQUE INDEX IF NOT EXISTS "CustomerAccountSummary_customerId_key" ON "CustomerAccountSummary"("customerId");
CREATE INDEX IF NOT EXISTS "CustomerAccountSummary_tenantId_currentOutstanding_idx" ON "CustomerAccountSummary"("tenantId", "currentOutstanding");
CREATE INDEX IF NOT EXISTS "CustomerAccountSummary_tenantId_updatedAt_idx" ON "CustomerAccountSummary"("tenantId", "updatedAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerLedger_tenantId_fkey') THEN
    ALTER TABLE "CustomerLedger" ADD CONSTRAINT "CustomerLedger_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerLedger_customerId_fkey') THEN
    ALTER TABLE "CustomerLedger" ADD CONSTRAINT "CustomerLedger_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerLedger_createdBy_fkey') THEN
    ALTER TABLE "CustomerLedger" ADD CONSTRAINT "CustomerLedger_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerPayment_tenantId_fkey') THEN
    ALTER TABLE "CustomerPayment" ADD CONSTRAINT "CustomerPayment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerPayment_customerId_fkey') THEN
    ALTER TABLE "CustomerPayment" ADD CONSTRAINT "CustomerPayment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerPayment_receivedByUserId_fkey') THEN
    ALTER TABLE "CustomerPayment" ADD CONSTRAINT "CustomerPayment_receivedByUserId_fkey" FOREIGN KEY ("receivedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerAccountSummary_tenantId_fkey') THEN
    ALTER TABLE "CustomerAccountSummary" ADD CONSTRAINT "CustomerAccountSummary_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerAccountSummary_customerId_fkey') THEN
    ALTER TABLE "CustomerAccountSummary" ADD CONSTRAINT "CustomerAccountSummary_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
