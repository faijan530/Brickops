-- Module 2: Master Data Management

ALTER TABLE "BrickSize" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "BrickSize" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "BrickSize_tenantId_status_idx" ON "BrickSize"("tenantId", "status");

ALTER TABLE "Unit" ADD COLUMN IF NOT EXISTS "code" TEXT;
UPDATE "Unit" SET "code" = UPPER(LEFT("name", 3)) WHERE "code" IS NULL;
ALTER TABLE "Unit" ALTER COLUMN "code" SET NOT NULL;
ALTER TABLE "Unit" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
DO $$ BEGIN
  CREATE UNIQUE INDEX "Unit_tenantId_code_key" ON "Unit"("tenantId", "code");
EXCEPTION WHEN duplicate_table THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS "Unit_tenantId_status_idx" ON "Unit"("tenantId", "status");

ALTER TABLE "MaterialType" ADD COLUMN IF NOT EXISTS "unitId" UUID;
ALTER TABLE "MaterialType" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "MaterialType" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

DO $$
DECLARE default_unit_id UUID;
BEGIN
  SELECT id INTO default_unit_id FROM "Unit" WHERE "name"='KG' LIMIT 1;
  IF default_unit_id IS NULL THEN
    SELECT id INTO default_unit_id FROM "Unit" LIMIT 1;
  END IF;

  UPDATE "MaterialType" SET "unitId" = default_unit_id WHERE "unitId" IS NULL;
END $$;

ALTER TABLE "MaterialType" ALTER COLUMN "unitId" SET NOT NULL;
ALTER TABLE "MaterialType" ADD CONSTRAINT "MaterialType_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "MaterialType_tenantId_status_idx" ON "MaterialType"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "MaterialType_tenantId_unitId_idx" ON "MaterialType"("tenantId", "unitId");

ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "ExpenseCategory_tenantId_status_idx" ON "ExpenseCategory"("tenantId", "status");

CREATE TABLE IF NOT EXISTS "Customer" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "mobile" TEXT,
  "gstin" TEXT,
  "address" TEXT,
  "district" TEXT,
  "state" TEXT,
  "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Vendor" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "mobile" TEXT,
  "gstin" TEXT,
  "address" TEXT,
  "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Vendor_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  CREATE UNIQUE INDEX "Customer_tenantId_mobile_key" ON "Customer"("tenantId", "mobile");
EXCEPTION WHEN duplicate_table THEN NULL; END $$;
DO $$ BEGIN
  CREATE UNIQUE INDEX "Customer_tenantId_gstin_key" ON "Customer"("tenantId", "gstin");
EXCEPTION WHEN duplicate_table THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "Customer_tenantId_name_idx" ON "Customer"("tenantId", "name");
CREATE INDEX IF NOT EXISTS "Customer_tenantId_status_idx" ON "Customer"("tenantId", "status");

DO $$ BEGIN
  CREATE UNIQUE INDEX "Vendor_tenantId_mobile_key" ON "Vendor"("tenantId", "mobile");
EXCEPTION WHEN duplicate_table THEN NULL; END $$;
DO $$ BEGIN
  CREATE UNIQUE INDEX "Vendor_tenantId_gstin_key" ON "Vendor"("tenantId", "gstin");
EXCEPTION WHEN duplicate_table THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "Vendor_tenantId_name_idx" ON "Vendor"("tenantId", "name");
CREATE INDEX IF NOT EXISTS "Vendor_tenantId_status_idx" ON "Vendor"("tenantId", "status");

ALTER TABLE "Customer" ADD CONSTRAINT "Customer_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
