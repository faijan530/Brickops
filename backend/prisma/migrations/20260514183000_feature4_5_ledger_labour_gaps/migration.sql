DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'LabourEntry'
  ) THEN
    ALTER TABLE "LabourEntry"
      ADD COLUMN IF NOT EXISTS "productionId" UUID,
      ADD COLUMN IF NOT EXISTS "contractorName" TEXT,
      ADD COLUMN IF NOT EXISTS "workerCount" INTEGER NOT NULL DEFAULT 1;

    CREATE INDEX IF NOT EXISTS "LabourEntry_tenantId_productionId_idx"
      ON "LabourEntry"("tenantId", "productionId");

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'LabourEntry_productionId_fkey'
    ) THEN
      ALTER TABLE "LabourEntry"
        ADD CONSTRAINT "LabourEntry_productionId_fkey"
        FOREIGN KEY ("productionId") REFERENCES "Production"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'FinishedGoodsAdjustmentType') THEN
    CREATE TYPE "FinishedGoodsAdjustmentType" AS ENUM ('INCREMENT', 'DECREMENT');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "FinishedGoodsAdjustment" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "brickSizeId" UUID NOT NULL,
  "adjustmentType" "FinishedGoodsAdjustmentType" NOT NULL,
  "quantity" DECIMAL(14,0) NOT NULL,
  "reason" TEXT NOT NULL,
  "notes" TEXT,
  "idempotencyKey" TEXT,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FinishedGoodsAdjustment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "FinishedGoodsAdjustment_tenantId_idempotencyKey_key"
  ON "FinishedGoodsAdjustment"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "FinishedGoodsAdjustment_tenantId_plantId_createdAt_idx"
  ON "FinishedGoodsAdjustment"("tenantId", "plantId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'FinishedGoodsAdjustment_tenantId_fkey'
  ) THEN
    ALTER TABLE "FinishedGoodsAdjustment"
      ADD CONSTRAINT "FinishedGoodsAdjustment_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'FinishedGoodsAdjustment_plantId_fkey'
  ) THEN
    ALTER TABLE "FinishedGoodsAdjustment"
      ADD CONSTRAINT "FinishedGoodsAdjustment_plantId_fkey"
      FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'FinishedGoodsAdjustment_brickSizeId_fkey'
  ) THEN
    ALTER TABLE "FinishedGoodsAdjustment"
      ADD CONSTRAINT "FinishedGoodsAdjustment_brickSizeId_fkey"
      FOREIGN KEY ("brickSizeId") REFERENCES "BrickSize"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'FinishedGoodsAdjustment_createdBy_fkey'
  ) THEN
    ALTER TABLE "FinishedGoodsAdjustment"
      ADD CONSTRAINT "FinishedGoodsAdjustment_createdBy_fkey"
      FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
