DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ProductionLedgerType') THEN
    CREATE TYPE "ProductionLedgerType" AS ENUM ('PRODUCTION_IN','DAMAGE_OUT','ADJUSTMENT');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ProductionReferenceType') THEN
    CREATE TYPE "ProductionReferenceType" AS ENUM ('PRODUCTION','DAMAGE','ADJUSTMENT');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SalesStatus') THEN
    CREATE TYPE "SalesStatus" AS ENUM ('DRAFT','CONFIRMED','DISPATCHED','DELIVERED','COMPLETED','CANCELLED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SalesPaymentStatus') THEN
    CREATE TYPE "SalesPaymentStatus" AS ENUM ('PAID','PARTIAL','DUE');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'DispatchStatus') THEN
    CREATE TYPE "DispatchStatus" AS ENUM ('PENDING','LOADING','IN_TRANSIT','DELIVERED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SalesLedgerType') THEN
    CREATE TYPE "SalesLedgerType" AS ENUM ('SALE_CREATED','STOCK_DEDUCTED','DISPATCH_CREATED','DELIVERY_CONFIRMED','INVOICE_GENERATED','STATUS_CHANGED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'InvoiceType') THEN
    CREATE TYPE "InvoiceType" AS ENUM ('GST','NON_GST');
  END IF;
END $$;

ALTER TYPE "ProductionLedgerType" ADD VALUE IF NOT EXISTS 'SALE_OUT';
ALTER TYPE "ProductionReferenceType" ADD VALUE IF NOT EXISTS 'SALE';

CREATE TABLE IF NOT EXISTS "Sale" (
  "id" UUID PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "salesStatus" "SalesStatus" NOT NULL DEFAULT 'DRAFT',
  "paymentStatus" "SalesPaymentStatus" NOT NULL,
  "invoiceType" "InvoiceType" NOT NULL DEFAULT 'GST',
  "invoiceNumber" TEXT,
  "salesDate" TIMESTAMP(3) NOT NULL,
  "deliveryDate" TIMESTAMP(3),
  "subtotalAmount" DECIMAL(14,2) NOT NULL,
  "gstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "dueAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "totalAmount" DECIMAL(14,2) NOT NULL,
  "notes" TEXT,
  "idempotencyKey" TEXT,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "SaleItem" (
  "id" UUID PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "saleId" UUID NOT NULL,
  "brickSizeId" UUID NOT NULL,
  "quantity" DECIMAL(14,0) NOT NULL,
  "rate" DECIMAL(14,2) NOT NULL,
  "amount" DECIMAL(14,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Dispatch" (
  "id" UUID PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "saleId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "vehicleNumber" TEXT NOT NULL,
  "driverName" TEXT NOT NULL,
  "driverPhone" TEXT,
  "dispatchStatus" "DispatchStatus" NOT NULL DEFAULT 'PENDING',
  "dispatchDate" TIMESTAMP(3) NOT NULL,
  "loadingNotes" TEXT,
  "idempotencyKey" TEXT,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Delivery" (
  "id" UUID PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "dispatchId" UUID NOT NULL,
  "deliveryOtp" TEXT,
  "deliveryPhotoUrl" TEXT,
  "deliveredBy" UUID NOT NULL,
  "deliveredAt" TIMESTAMP(3) NOT NULL,
  "idempotencyKey" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "SalesLedger" (
  "id" UUID PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "saleId" UUID NOT NULL,
  "ledgerType" "SalesLedgerType" NOT NULL,
  "referenceType" TEXT NOT NULL,
  "referenceId" UUID,
  "notes" TEXT,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "Sale_tenantId_idempotencyKey_key" ON "Sale"("tenantId", "idempotencyKey");
CREATE UNIQUE INDEX IF NOT EXISTS "Sale_tenantId_invoiceNumber_key" ON "Sale"("tenantId", "invoiceNumber");
CREATE INDEX IF NOT EXISTS "Sale_tenantId_plantId_salesDate_idx" ON "Sale"("tenantId", "plantId", "salesDate");
CREATE INDEX IF NOT EXISTS "Sale_tenantId_customerId_salesDate_idx" ON "Sale"("tenantId", "customerId", "salesDate");

CREATE INDEX IF NOT EXISTS "SaleItem_tenantId_saleId_idx" ON "SaleItem"("tenantId", "saleId");
CREATE INDEX IF NOT EXISTS "SaleItem_tenantId_brickSizeId_createdAt_idx" ON "SaleItem"("tenantId", "brickSizeId", "createdAt");

CREATE UNIQUE INDEX IF NOT EXISTS "Dispatch_tenantId_idempotencyKey_key" ON "Dispatch"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "Dispatch_tenantId_dispatchDate_dispatchStatus_idx" ON "Dispatch"("tenantId", "dispatchDate", "dispatchStatus");
CREATE INDEX IF NOT EXISTS "Dispatch_tenantId_saleId_idx" ON "Dispatch"("tenantId", "saleId");

CREATE UNIQUE INDEX IF NOT EXISTS "Delivery_tenantId_idempotencyKey_key" ON "Delivery"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "Delivery_tenantId_dispatchId_idx" ON "Delivery"("tenantId", "dispatchId");
CREATE INDEX IF NOT EXISTS "Delivery_tenantId_deliveredAt_idx" ON "Delivery"("tenantId", "deliveredAt");

CREATE INDEX IF NOT EXISTS "SalesLedger_tenantId_saleId_createdAt_idx" ON "SalesLedger"("tenantId", "saleId", "createdAt");
CREATE INDEX IF NOT EXISTS "SalesLedger_tenantId_createdAt_idx" ON "SalesLedger"("tenantId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Sale_tenantId_fkey') THEN
    ALTER TABLE "Sale" ADD CONSTRAINT "Sale_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Sale_plantId_fkey') THEN
    ALTER TABLE "Sale" ADD CONSTRAINT "Sale_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Sale_customerId_fkey') THEN
    ALTER TABLE "Sale" ADD CONSTRAINT "Sale_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Sale_createdBy_fkey') THEN
    ALTER TABLE "Sale" ADD CONSTRAINT "Sale_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SaleItem_tenantId_fkey') THEN
    ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SaleItem_saleId_fkey') THEN
    ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SaleItem_brickSizeId_fkey') THEN
    ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_brickSizeId_fkey" FOREIGN KEY ("brickSizeId") REFERENCES "BrickSize"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Dispatch_tenantId_fkey') THEN
    ALTER TABLE "Dispatch" ADD CONSTRAINT "Dispatch_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Dispatch_saleId_fkey') THEN
    ALTER TABLE "Dispatch" ADD CONSTRAINT "Dispatch_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Dispatch_plantId_fkey') THEN
    ALTER TABLE "Dispatch" ADD CONSTRAINT "Dispatch_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Dispatch_createdBy_fkey') THEN
    ALTER TABLE "Dispatch" ADD CONSTRAINT "Dispatch_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Delivery_tenantId_fkey') THEN
    ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Delivery_dispatchId_fkey') THEN
    ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_dispatchId_fkey" FOREIGN KEY ("dispatchId") REFERENCES "Dispatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Delivery_deliveredBy_fkey') THEN
    ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_deliveredBy_fkey" FOREIGN KEY ("deliveredBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SalesLedger_tenantId_fkey') THEN
    ALTER TABLE "SalesLedger" ADD CONSTRAINT "SalesLedger_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SalesLedger_saleId_fkey') THEN
    ALTER TABLE "SalesLedger" ADD CONSTRAINT "SalesLedger_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SalesLedger_createdBy_fkey') THEN
    ALTER TABLE "SalesLedger" ADD CONSTRAINT "SalesLedger_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
