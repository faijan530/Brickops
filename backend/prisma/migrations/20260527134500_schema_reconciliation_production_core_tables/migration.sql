-- Reconcile missing Production and ProductionMaterialConsumption tables in historical migration chains.

CREATE TABLE IF NOT EXISTS "Production" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "brickSizeId" UUID NOT NULL,
  "productionDate" TIMESTAMP(3) NOT NULL,
  "shift" TEXT,
  "quantityProduced" DECIMAL(14,0) NOT NULL,
  "notes" TEXT,
  "idempotencyKey" TEXT,
  "recipeId" UUID,
  "recipeName" TEXT,
  "recipeVersion" INTEGER,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Production_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Production_tenantId_idempotencyKey_key"
  ON "Production"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "Production_tenantId_plantId_productionDate_idx"
  ON "Production"("tenantId", "plantId", "productionDate");

CREATE TABLE IF NOT EXISTS "ProductionMaterialConsumption" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "productionId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "unitId" UUID NOT NULL,
  "quantityConsumed" DECIMAL(14,3) NOT NULL,
  "calculatedQuantity" DECIMAL(14,3),
  "isOverridden" BOOLEAN NOT NULL DEFAULT false,
  "overrideReason" TEXT,
  "overrideActorId" UUID,
  "overrideTimestamp" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductionMaterialConsumption_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProductionMaterialConsumption_productionId_materialId_key"
  ON "ProductionMaterialConsumption"("productionId", "materialId");
CREATE INDEX IF NOT EXISTS "ProductionMaterialConsumption_tenantId_productionId_idx"
  ON "ProductionMaterialConsumption"("tenantId", "productionId");
CREATE INDEX IF NOT EXISTS "ProductionMaterialConsumption_overrideActorId_idx"
  ON "ProductionMaterialConsumption"("overrideActorId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Production_tenantId_fkey') THEN
    ALTER TABLE "Production"
      ADD CONSTRAINT "Production_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Production_plantId_fkey') THEN
    ALTER TABLE "Production"
      ADD CONSTRAINT "Production_plantId_fkey"
      FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Production_brickSizeId_fkey') THEN
    ALTER TABLE "Production"
      ADD CONSTRAINT "Production_brickSizeId_fkey"
      FOREIGN KEY ("brickSizeId") REFERENCES "BrickSize"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Production_createdBy_fkey') THEN
    ALTER TABLE "Production"
      ADD CONSTRAINT "Production_createdBy_fkey"
      FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Production_recipeId_fkey') THEN
    ALTER TABLE "Production"
      ADD CONSTRAINT "Production_recipeId_fkey"
      FOREIGN KEY ("recipeId") REFERENCES "ProductionRecipe"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionMaterialConsumption_tenantId_fkey') THEN
    ALTER TABLE "ProductionMaterialConsumption"
      ADD CONSTRAINT "ProductionMaterialConsumption_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionMaterialConsumption_productionId_fkey') THEN
    ALTER TABLE "ProductionMaterialConsumption"
      ADD CONSTRAINT "ProductionMaterialConsumption_productionId_fkey"
      FOREIGN KEY ("productionId") REFERENCES "Production"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionMaterialConsumption_materialId_fkey') THEN
    ALTER TABLE "ProductionMaterialConsumption"
      ADD CONSTRAINT "ProductionMaterialConsumption_materialId_fkey"
      FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionMaterialConsumption_unitId_fkey') THEN
    ALTER TABLE "ProductionMaterialConsumption"
      ADD CONSTRAINT "ProductionMaterialConsumption_unitId_fkey"
      FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionMaterialConsumption_overrideActorId_fkey') THEN
    ALTER TABLE "ProductionMaterialConsumption"
      ADD CONSTRAINT "ProductionMaterialConsumption_overrideActorId_fkey"
      FOREIGN KEY ("overrideActorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ProductionCostSnapshot')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProductionCostSnapshot_productionId_fkey') THEN
    ALTER TABLE "ProductionCostSnapshot"
      ADD CONSTRAINT "ProductionCostSnapshot_productionId_fkey"
      FOREIGN KEY ("productionId") REFERENCES "Production"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'LabourEntry')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LabourEntry_productionId_fkey') THEN
    ALTER TABLE "LabourEntry"
      ADD CONSTRAINT "LabourEntry_productionId_fkey"
      FOREIGN KEY ("productionId") REFERENCES "Production"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;
