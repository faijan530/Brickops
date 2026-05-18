-- Module 4A: Production Recipe & Auto Consumption Engine (shadow-safe)

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Production') THEN
    ALTER TABLE "Production"
      ADD COLUMN IF NOT EXISTS "recipeId" UUID,
      ADD COLUMN IF NOT EXISTS "recipeName" TEXT,
      ADD COLUMN IF NOT EXISTS "recipeVersion" INTEGER;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ProductionMaterialConsumption') THEN
    ALTER TABLE "ProductionMaterialConsumption"
      ADD COLUMN IF NOT EXISTS "calculatedQuantity" DECIMAL(14,3),
      ADD COLUMN IF NOT EXISTS "isOverridden" BOOLEAN NOT NULL DEFAULT false;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ProductionRecipe" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "brickSizeId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "ProductionRecipe_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ProductionRecipeMaterial" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "recipeId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "unitId" UUID NOT NULL,
  "consumptionPerUnit" DECIMAL(14,6) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProductionRecipeMaterial_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ProductionCostSnapshot" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "productionId" UUID NOT NULL,
  "totalMaterialCost" DECIMAL(14,2) NOT NULL,
  "costPerBrick" DECIMAL(14,4) NOT NULL,
  "materialBreakdown" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductionCostSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProductionRecipeMaterial_recipeId_materialId_key" ON "ProductionRecipeMaterial"("recipeId", "materialId");
CREATE UNIQUE INDEX IF NOT EXISTS "ProductionCostSnapshot_productionId_key" ON "ProductionCostSnapshot"("productionId");
CREATE INDEX IF NOT EXISTS "ProductionRecipe_tenantId_brickSizeId_isActive_idx" ON "ProductionRecipe"("tenantId", "brickSizeId", "isActive");
CREATE INDEX IF NOT EXISTS "ProductionRecipe_tenantId_isDefault_idx" ON "ProductionRecipe"("tenantId", "isDefault");
CREATE INDEX IF NOT EXISTS "ProductionRecipeMaterial_tenantId_recipeId_idx" ON "ProductionRecipeMaterial"("tenantId", "recipeId");
CREATE INDEX IF NOT EXISTS "ProductionCostSnapshot_tenantId_createdAt_idx" ON "ProductionCostSnapshot"("tenantId", "createdAt");

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Production')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Production_recipeId_fkey') THEN
    ALTER TABLE "Production"
      ADD CONSTRAINT "Production_recipeId_fkey"
      FOREIGN KEY ("recipeId") REFERENCES "ProductionRecipe"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionRecipe_tenantId_fkey') THEN
    ALTER TABLE "ProductionRecipe"
      ADD CONSTRAINT "ProductionRecipe_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionRecipe_brickSizeId_fkey') THEN
    ALTER TABLE "ProductionRecipe"
      ADD CONSTRAINT "ProductionRecipe_brickSizeId_fkey"
      FOREIGN KEY ("brickSizeId") REFERENCES "BrickSize"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionRecipeMaterial_tenantId_fkey') THEN
    ALTER TABLE "ProductionRecipeMaterial"
      ADD CONSTRAINT "ProductionRecipeMaterial_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionRecipeMaterial_recipeId_fkey') THEN
    ALTER TABLE "ProductionRecipeMaterial"
      ADD CONSTRAINT "ProductionRecipeMaterial_recipeId_fkey"
      FOREIGN KEY ("recipeId") REFERENCES "ProductionRecipe"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionRecipeMaterial_materialId_fkey') THEN
    ALTER TABLE "ProductionRecipeMaterial"
      ADD CONSTRAINT "ProductionRecipeMaterial_materialId_fkey"
      FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionRecipeMaterial_unitId_fkey') THEN
    ALTER TABLE "ProductionRecipeMaterial"
      ADD CONSTRAINT "ProductionRecipeMaterial_unitId_fkey"
      FOREIGN KEY ("unitId") REFERENCES "Unit"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionCostSnapshot_tenantId_fkey') THEN
    ALTER TABLE "ProductionCostSnapshot"
      ADD CONSTRAINT "ProductionCostSnapshot_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Production')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionCostSnapshot_productionId_fkey') THEN
    ALTER TABLE "ProductionCostSnapshot"
      ADD CONSTRAINT "ProductionCostSnapshot_productionId_fkey"
      FOREIGN KEY ("productionId") REFERENCES "Production"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
