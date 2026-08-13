-- Create LabourCategory table and relate to Labour and LabourWorkEntry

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

-- Add defaultLabourCategoryId to Labour
ALTER TABLE "Labour" ADD COLUMN IF NOT EXISTS "defaultLabourCategoryId" UUID;

-- Add labourCategoryId to LabourWorkEntry
ALTER TABLE "LabourWorkEntry" ADD COLUMN IF NOT EXISTS "labourCategoryId" UUID;

-- Foreign Keys
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourCategory_tenantId_fkey') THEN
    ALTER TABLE "LabourCategory" ADD CONSTRAINT "LabourCategory_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourCategory_createdBy_fkey') THEN
    ALTER TABLE "LabourCategory" ADD CONSTRAINT "LabourCategory_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Labour_defaultLabourCategoryId_fkey') THEN
    ALTER TABLE "Labour" ADD CONSTRAINT "Labour_defaultLabourCategoryId_fkey" FOREIGN KEY ("defaultLabourCategoryId") REFERENCES "LabourCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourWorkEntry_labourCategoryId_fkey') THEN
    ALTER TABLE "LabourWorkEntry" ADD CONSTRAINT "LabourWorkEntry_labourCategoryId_fkey" FOREIGN KEY ("labourCategoryId") REFERENCES "LabourCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
