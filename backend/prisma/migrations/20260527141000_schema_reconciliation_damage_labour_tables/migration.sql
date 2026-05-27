-- Reconcile missing DamagedBrick and LabourEntry tables in historical migration chains.

CREATE TABLE IF NOT EXISTS "LabourEntry" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "productionId" UUID,
  "contractorName" TEXT,
  "labourGroupName" TEXT NOT NULL,
  "workerCount" INTEGER NOT NULL DEFAULT 1,
  "workDate" TIMESTAMP(3) NOT NULL,
  "wageAmount" DECIMAL(14,2) NOT NULL,
  "notes" TEXT,
  "idempotencyKey" TEXT,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LabourEntry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LabourEntry_tenantId_idempotencyKey_key"
  ON "LabourEntry"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "LabourEntry_tenantId_plantId_workDate_idx"
  ON "LabourEntry"("tenantId", "plantId", "workDate");
CREATE INDEX IF NOT EXISTS "LabourEntry_tenantId_productionId_idx"
  ON "LabourEntry"("tenantId", "productionId");

CREATE TABLE IF NOT EXISTS "DamagedBrick" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "brickSizeId" UUID NOT NULL,
  "quantity" DECIMAL(14,0) NOT NULL,
  "reason" TEXT NOT NULL,
  "notes" TEXT,
  "idempotencyKey" TEXT,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DamagedBrick_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DamagedBrick_tenantId_idempotencyKey_key"
  ON "DamagedBrick"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "DamagedBrick_tenantId_plantId_createdAt_idx"
  ON "DamagedBrick"("tenantId", "plantId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourEntry_tenantId_fkey') THEN
    ALTER TABLE "LabourEntry"
      ADD CONSTRAINT "LabourEntry_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourEntry_plantId_fkey') THEN
    ALTER TABLE "LabourEntry"
      ADD CONSTRAINT "LabourEntry_plantId_fkey"
      FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourEntry_createdBy_fkey') THEN
    ALTER TABLE "LabourEntry"
      ADD CONSTRAINT "LabourEntry_createdBy_fkey"
      FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourEntry_productionId_fkey') THEN
    ALTER TABLE "LabourEntry"
      ADD CONSTRAINT "LabourEntry_productionId_fkey"
      FOREIGN KEY ("productionId") REFERENCES "Production"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DamagedBrick_tenantId_fkey') THEN
    ALTER TABLE "DamagedBrick"
      ADD CONSTRAINT "DamagedBrick_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DamagedBrick_plantId_fkey') THEN
    ALTER TABLE "DamagedBrick"
      ADD CONSTRAINT "DamagedBrick_plantId_fkey"
      FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DamagedBrick_brickSizeId_fkey') THEN
    ALTER TABLE "DamagedBrick"
      ADD CONSTRAINT "DamagedBrick_brickSizeId_fkey"
      FOREIGN KEY ("brickSizeId") REFERENCES "BrickSize"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DamagedBrick_createdBy_fkey') THEN
    ALTER TABLE "DamagedBrick"
      ADD CONSTRAINT "DamagedBrick_createdBy_fkey"
      FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END
$$;
