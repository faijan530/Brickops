-- Invoice snapshot and ledger hardening for simplified Module 5

CREATE TABLE IF NOT EXISTS "InvoiceCounter" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "invoiceYear" INTEGER NOT NULL,
  "lastSequence" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InvoiceCounter_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "InvoiceCounter_tenantId_invoiceYear_key" ON "InvoiceCounter"("tenantId", "invoiceYear");
CREATE INDEX IF NOT EXISTS "InvoiceCounter_tenantId_invoiceYear_idx" ON "InvoiceCounter"("tenantId", "invoiceYear");

CREATE TABLE IF NOT EXISTS "InvoiceSnapshot" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "saleId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "customerName" TEXT NOT NULL,
  "customerGstin" TEXT,
  "customerAddress" TEXT,
  "customerMobile" TEXT,
  "invoiceType" "InvoiceType" NOT NULL,
  "invoiceNumber" TEXT NOT NULL,
  "salesDate" TIMESTAMP(3) NOT NULL,
  "subtotalAmount" DECIMAL(14,2) NOT NULL,
  "gstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "totalAmount" DECIMAL(14,2) NOT NULL,
  "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "dueAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InvoiceSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "InvoiceSnapshot_saleId_key" ON "InvoiceSnapshot"("saleId");
CREATE UNIQUE INDEX IF NOT EXISTS "InvoiceSnapshot_tenantId_invoiceNumber_key" ON "InvoiceSnapshot"("tenantId", "invoiceNumber");
CREATE INDEX IF NOT EXISTS "InvoiceSnapshot_tenantId_plantId_salesDate_idx" ON "InvoiceSnapshot"("tenantId", "plantId", "salesDate");
CREATE INDEX IF NOT EXISTS "InvoiceSnapshot_tenantId_customerName_idx" ON "InvoiceSnapshot"("tenantId", "customerName");

CREATE TABLE IF NOT EXISTS "InvoiceSnapshotItem" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "invoiceSnapshotId" UUID NOT NULL,
  "brickSizeId" UUID,
  "itemName" TEXT NOT NULL,
  "quantity" DECIMAL(14,0) NOT NULL,
  "rate" DECIMAL(14,2) NOT NULL,
  "amount" DECIMAL(14,2) NOT NULL,
  "gstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InvoiceSnapshotItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "InvoiceSnapshotItem_tenantId_invoiceSnapshotId_idx" ON "InvoiceSnapshotItem"("tenantId", "invoiceSnapshotId");

ALTER TABLE "InvoiceCounter" ADD CONSTRAINT "InvoiceCounter_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InvoiceSnapshot" ADD CONSTRAINT "InvoiceSnapshot_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InvoiceSnapshot" ADD CONSTRAINT "InvoiceSnapshot_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InvoiceSnapshotItem" ADD CONSTRAINT "InvoiceSnapshotItem_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InvoiceSnapshotItem" ADD CONSTRAINT "InvoiceSnapshotItem_invoiceSnapshotId_fkey" FOREIGN KEY ("invoiceSnapshotId") REFERENCES "InvoiceSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InvoiceSnapshotItem" ADD CONSTRAINT "InvoiceSnapshotItem_brickSizeId_fkey" FOREIGN KEY ("brickSizeId") REFERENCES "BrickSize"("id") ON DELETE SET NULL ON UPDATE CASCADE;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SalesLedgerType') THEN
    BEGIN
      ALTER TYPE "SalesLedgerType" ADD VALUE IF NOT EXISTS 'SALE_CANCELLED';
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
