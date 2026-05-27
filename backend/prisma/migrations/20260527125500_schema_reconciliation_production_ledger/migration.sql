-- Reconcile missing ProductionLedger table in historical migrations.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ProductionLedgerType') THEN
    CREATE TYPE "ProductionLedgerType" AS ENUM ('PRODUCTION_IN', 'DAMAGE_OUT', 'ADJUSTMENT', 'SALE_OUT');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ProductionReferenceType') THEN
    CREATE TYPE "ProductionReferenceType" AS ENUM ('PRODUCTION', 'DAMAGE', 'ADJUSTMENT', 'SALE');
  END IF;
END $$;

ALTER TYPE "ProductionLedgerType" ADD VALUE IF NOT EXISTS 'SALE_OUT';
ALTER TYPE "ProductionReferenceType" ADD VALUE IF NOT EXISTS 'SALE';

CREATE TABLE IF NOT EXISTS "ProductionLedger" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "brickSizeId" UUID NOT NULL,
  "ledgerType" "ProductionLedgerType" NOT NULL,
  "referenceType" "ProductionReferenceType" NOT NULL,
  "referenceId" UUID,
  "quantity" DECIMAL(14,0) NOT NULL,
  "balanceAfter" DECIMAL(14,0) NOT NULL,
  "notes" TEXT,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductionLedger_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ProductionLedger_tenantId_plantId_brickSizeId_createdAt_idx"
  ON "ProductionLedger"("tenantId", "plantId", "brickSizeId", "createdAt");
CREATE INDEX IF NOT EXISTS "ProductionLedger_tenantId_createdAt_idx"
  ON "ProductionLedger"("tenantId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionLedger_tenantId_fkey') THEN
    ALTER TABLE "ProductionLedger"
      ADD CONSTRAINT "ProductionLedger_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionLedger_plantId_fkey') THEN
    ALTER TABLE "ProductionLedger"
      ADD CONSTRAINT "ProductionLedger_plantId_fkey"
      FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionLedger_brickSizeId_fkey') THEN
    ALTER TABLE "ProductionLedger"
      ADD CONSTRAINT "ProductionLedger_brickSizeId_fkey"
      FOREIGN KEY ("brickSizeId") REFERENCES "BrickSize"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionLedger_createdBy_fkey') THEN
    ALTER TABLE "ProductionLedger"
      ADD CONSTRAINT "ProductionLedger_createdBy_fkey"
      FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
