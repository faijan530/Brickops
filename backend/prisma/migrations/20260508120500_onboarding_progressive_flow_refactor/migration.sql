-- CreateEnum
CREATE TYPE "EntityStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "OnboardingNextStep" AS ENUM ('PLANT_SETUP', 'MASTER_SETUP', 'COMPLETED');

-- Tenant reshape
ALTER TABLE "Tenant" ADD COLUMN "businessName" TEXT;
ALTER TABLE "Tenant" ADD COLUMN "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE';
UPDATE "Tenant" SET "businessName" = "name" WHERE "businessName" IS NULL;
ALTER TABLE "Tenant" ALTER COLUMN "businessName" SET NOT NULL;
ALTER TABLE "Tenant" ALTER COLUMN "businessType" DROP NOT NULL;

-- User reshape
ALTER TABLE "User" ADD COLUMN "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "User" ALTER COLUMN "email" DROP NOT NULL;

-- Plant reshape
ALTER TABLE "Plant" ADD COLUMN "isDefault" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Plant" ADD COLUMN "mobile" TEXT;
ALTER TABLE "Plant" ADD COLUMN "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE';

-- UserPlant reshape
ALTER TABLE "UserPlant" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "UserPlant" ADD COLUMN "tenantId" UUID;
ALTER TABLE "UserPlant" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "UserPlant" up
SET "tenantId" = p."tenantId"
FROM "Plant" p
WHERE p."id" = up."plantId";
ALTER TABLE "UserPlant" ALTER COLUMN "tenantId" SET NOT NULL;

-- Backfill default/active plant state
WITH first_plants AS (
  SELECT DISTINCT ON ("tenantId") "id", "tenantId"
  FROM "Plant"
  ORDER BY "tenantId", "createdAt" ASC
)
UPDATE "Plant" p
SET "isDefault" = true
FROM first_plants fp
WHERE p."id" = fp."id";

UPDATE "UserPlant" up
SET "isActive" = true
FROM "Plant" p
WHERE p."id" = up."plantId" AND p."isDefault" = true;

-- Create onboarding/master tables
CREATE TABLE "OnboardingStatus" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "plantSetupCompleted" BOOLEAN NOT NULL DEFAULT false,
    "masterSetupCompleted" BOOLEAN NOT NULL DEFAULT false,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "nextStep" "OnboardingNextStep" NOT NULL DEFAULT 'PLANT_SETUP',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "OnboardingStatus_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BrickSize" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "sizeLabel" TEXT NOT NULL,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BrickSize_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Unit" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Unit_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MaterialType" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MaterialType_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExpenseCategory" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ExpenseCategory_pkey" PRIMARY KEY ("id")
);

-- Seed onboarding status for existing tenants
INSERT INTO "OnboardingStatus" ("id", "tenantId", "plantSetupCompleted", "masterSetupCompleted", "completed", "nextStep", "createdAt", "updatedAt")
SELECT md5(random()::text || clock_timestamp()::text)::uuid, t."id", true, false, false, 'MASTER_SETUP', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Tenant" t
WHERE NOT EXISTS (
  SELECT 1 FROM "OnboardingStatus" os WHERE os."tenantId" = t."id"
);

-- Index/unique changes
DROP INDEX IF EXISTS "Tenant_mobile_key";
DROP INDEX IF EXISTS "Tenant_email_key";
DROP INDEX IF EXISTS "Role_tenantId_name_key";
CREATE UNIQUE INDEX "Role_tenantId_name_key" ON "Role"("tenantId", "name");
CREATE UNIQUE INDEX "Tenant_gstin_key" ON "Tenant"("gstin");
CREATE UNIQUE INDEX "Plant_tenantId_name_key" ON "Plant"("tenantId", "name");
CREATE INDEX "UserPlant_tenantId_idx" ON "UserPlant"("tenantId");
CREATE UNIQUE INDEX "OnboardingStatus_tenantId_key" ON "OnboardingStatus"("tenantId");
CREATE UNIQUE INDEX "BrickSize_tenantId_name_key" ON "BrickSize"("tenantId", "name");
CREATE UNIQUE INDEX "Unit_tenantId_name_key" ON "Unit"("tenantId", "name");
CREATE UNIQUE INDEX "MaterialType_tenantId_name_key" ON "MaterialType"("tenantId", "name");
CREATE UNIQUE INDEX "ExpenseCategory_tenantId_name_key" ON "ExpenseCategory"("tenantId", "name");

-- Foreign keys
ALTER TABLE "UserPlant" ADD CONSTRAINT "UserPlant_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OnboardingStatus" ADD CONSTRAINT "OnboardingStatus_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BrickSize" ADD CONSTRAINT "BrickSize_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Unit" ADD CONSTRAINT "Unit_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MaterialType" ADD CONSTRAINT "MaterialType_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ExpenseCategory" ADD CONSTRAINT "ExpenseCategory_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Drop obsolete columns
ALTER TABLE "Plant" DROP COLUMN "isActive";
ALTER TABLE "User" DROP COLUMN "isActive";
ALTER TABLE "Tenant" DROP COLUMN "name";
ALTER TABLE "Tenant" DROP COLUMN "mobile";
ALTER TABLE "Tenant" DROP COLUMN "email";
