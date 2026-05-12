DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'MaterialPurchasePaymentStatus') THEN
    CREATE TYPE "MaterialPurchasePaymentStatus" AS ENUM ('PAID', 'PARTIAL', 'DUE');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'MaterialStockLedgerType') THEN
    CREATE TYPE "MaterialStockLedgerType" AS ENUM ('PURCHASE_IN', 'PRODUCTION_OUT', 'ADJUSTMENT', 'DAMAGE');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'MaterialAdjustmentType') THEN
    CREATE TYPE "MaterialAdjustmentType" AS ENUM ('INCREMENT', 'DECREMENT');
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'InventoryReferenceType') THEN
    CREATE TYPE "InventoryReferenceType" AS ENUM ('PURCHASE', 'ADJUSTMENT', 'PRODUCTION', 'PAYMENT');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "MaterialPurchase" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "vendorId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "unitId" UUID NOT NULL,
  "quantity" DECIMAL(14,3) NOT NULL,
  "rate" DECIMAL(14,2) NOT NULL,
  "materialAmount" DECIMAL(14,2) NOT NULL,
  "transportCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "totalAmount" DECIMAL(14,2) NOT NULL,
  "paymentStatus" "MaterialPurchasePaymentStatus" NOT NULL,
  "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "dueAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "paymentMethod" "VendorPaymentMethod",
  "paymentDate" TIMESTAMP(3),
  "paymentNotes" TEXT,
  "invoiceNumber" TEXT,
  "purchaseDate" TIMESTAMP(3) NOT NULL,
  "notes" TEXT,
  "idempotencyKey" TEXT,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MaterialPurchase_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "MaterialStock" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "unitId" UUID NOT NULL,
  "currentQuantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
  "lowStockThreshold" DECIMAL(14,3) NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MaterialStock_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "MaterialStockLedger" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "ledgerType" "MaterialStockLedgerType" NOT NULL,
  "referenceType" "InventoryReferenceType" NOT NULL,
  "referenceId" UUID,
  "quantity" DECIMAL(14,3) NOT NULL,
  "balanceAfter" DECIMAL(14,3) NOT NULL,
  "notes" TEXT,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MaterialStockLedger_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "MaterialAdjustment" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "unitId" UUID NOT NULL,
  "adjustmentType" "MaterialAdjustmentType" NOT NULL,
  "quantity" DECIMAL(14,3) NOT NULL,
  "reason" TEXT NOT NULL,
  "notes" TEXT,
  "idempotencyKey" TEXT,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MaterialAdjustment_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "MaterialPurchase" ADD COLUMN IF NOT EXISTS "unitId" UUID;
ALTER TABLE "MaterialPurchase" ADD COLUMN IF NOT EXISTS "materialAmount" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "MaterialPurchase" ADD COLUMN IF NOT EXISTS "transportCost" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "MaterialPurchase" ADD COLUMN IF NOT EXISTS "paymentStatus" "MaterialPurchasePaymentStatus";
ALTER TABLE "MaterialPurchase" ADD COLUMN IF NOT EXISTS "paymentMethod" "VendorPaymentMethod";
ALTER TABLE "MaterialPurchase" ADD COLUMN IF NOT EXISTS "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "MaterialPurchase" ADD COLUMN IF NOT EXISTS "dueAmount" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "MaterialPurchase" ADD COLUMN IF NOT EXISTS "createdBy" UUID;

ALTER TABLE "MaterialStock" ADD COLUMN IF NOT EXISTS "unitId" UUID;
ALTER TABLE "MaterialStock" ADD COLUMN IF NOT EXISTS "lowStockThreshold" DECIMAL(14,3) NOT NULL DEFAULT 0;

ALTER TABLE "MaterialStockLedger" ADD COLUMN IF NOT EXISTS "createdBy" UUID;
ALTER TABLE "MaterialStockLedger" ADD COLUMN IF NOT EXISTS "referenceType" "InventoryReferenceType";
ALTER TABLE "MaterialStockLedger" ADD COLUMN IF NOT EXISTS "balanceAfter" DECIMAL(14,3);

ALTER TABLE "MaterialAdjustment" ADD COLUMN IF NOT EXISTS "unitId" UUID;
ALTER TABLE "MaterialAdjustment" ADD COLUMN IF NOT EXISTS "createdBy" UUID;

CREATE UNIQUE INDEX IF NOT EXISTS "MaterialPurchase_tenantId_idempotencyKey_key" ON "MaterialPurchase"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "MaterialPurchase_tenantId_plantId_purchaseDate_idx" ON "MaterialPurchase"("tenantId", "plantId", "purchaseDate");
CREATE INDEX IF NOT EXISTS "MaterialPurchase_tenantId_vendorId_purchaseDate_idx" ON "MaterialPurchase"("tenantId", "vendorId", "purchaseDate");
CREATE INDEX IF NOT EXISTS "MaterialPurchase_tenantId_materialId_purchaseDate_idx" ON "MaterialPurchase"("tenantId", "materialId", "purchaseDate");

CREATE UNIQUE INDEX IF NOT EXISTS "MaterialStock_tenantId_plantId_materialId_key" ON "MaterialStock"("tenantId", "plantId", "materialId");
CREATE INDEX IF NOT EXISTS "MaterialStock_tenantId_plantId_currentQuantity_idx" ON "MaterialStock"("tenantId", "plantId", "currentQuantity");
CREATE INDEX IF NOT EXISTS "MaterialStock_tenantId_materialId_idx" ON "MaterialStock"("tenantId", "materialId");

CREATE INDEX IF NOT EXISTS "MaterialStockLedger_tenantId_plantId_materialId_createdAt_idx" ON "MaterialStockLedger"("tenantId", "plantId", "materialId", "createdAt");
CREATE INDEX IF NOT EXISTS "MaterialStockLedger_tenantId_createdAt_idx" ON "MaterialStockLedger"("tenantId", "createdAt");

CREATE UNIQUE INDEX IF NOT EXISTS "MaterialAdjustment_tenantId_idempotencyKey_key" ON "MaterialAdjustment"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "MaterialAdjustment_tenantId_plantId_materialId_createdAt_idx" ON "MaterialAdjustment"("tenantId", "plantId", "materialId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialPurchase_tenantId_fkey') THEN
    ALTER TABLE "MaterialPurchase" ADD CONSTRAINT "MaterialPurchase_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialPurchase_plantId_fkey') THEN
    ALTER TABLE "MaterialPurchase" ADD CONSTRAINT "MaterialPurchase_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialPurchase_vendorId_fkey') THEN
    ALTER TABLE "MaterialPurchase" ADD CONSTRAINT "MaterialPurchase_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialPurchase_materialId_fkey') THEN
    ALTER TABLE "MaterialPurchase" ADD CONSTRAINT "MaterialPurchase_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialPurchase_unitId_fkey') THEN
    ALTER TABLE "MaterialPurchase" ADD CONSTRAINT "MaterialPurchase_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialPurchase_createdBy_fkey') THEN
    ALTER TABLE "MaterialPurchase" ADD CONSTRAINT "MaterialPurchase_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialStock_tenantId_fkey') THEN
    ALTER TABLE "MaterialStock" ADD CONSTRAINT "MaterialStock_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialStock_plantId_fkey') THEN
    ALTER TABLE "MaterialStock" ADD CONSTRAINT "MaterialStock_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialStock_materialId_fkey') THEN
    ALTER TABLE "MaterialStock" ADD CONSTRAINT "MaterialStock_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialStock_unitId_fkey') THEN
    ALTER TABLE "MaterialStock" ADD CONSTRAINT "MaterialStock_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialStockLedger_tenantId_fkey') THEN
    ALTER TABLE "MaterialStockLedger" ADD CONSTRAINT "MaterialStockLedger_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialStockLedger_plantId_fkey') THEN
    ALTER TABLE "MaterialStockLedger" ADD CONSTRAINT "MaterialStockLedger_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialStockLedger_materialId_fkey') THEN
    ALTER TABLE "MaterialStockLedger" ADD CONSTRAINT "MaterialStockLedger_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialStockLedger_createdBy_fkey') THEN
    ALTER TABLE "MaterialStockLedger" ADD CONSTRAINT "MaterialStockLedger_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialAdjustment_tenantId_fkey') THEN
    ALTER TABLE "MaterialAdjustment" ADD CONSTRAINT "MaterialAdjustment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialAdjustment_plantId_fkey') THEN
    ALTER TABLE "MaterialAdjustment" ADD CONSTRAINT "MaterialAdjustment_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialAdjustment_materialId_fkey') THEN
    ALTER TABLE "MaterialAdjustment" ADD CONSTRAINT "MaterialAdjustment_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialAdjustment_unitId_fkey') THEN
    ALTER TABLE "MaterialAdjustment" ADD CONSTRAINT "MaterialAdjustment_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MaterialAdjustment_createdBy_fkey') THEN
    ALTER TABLE "MaterialAdjustment" ADD CONSTRAINT "MaterialAdjustment_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
