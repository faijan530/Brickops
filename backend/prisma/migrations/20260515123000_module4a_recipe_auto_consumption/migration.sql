-- Module 4A: Production Recipe & Auto Consumption Engine

ALTER TABLE "Production"
ADD COLUMN "recipeId" UUID,
ADD COLUMN "recipeName" TEXT,
ADD COLUMN "recipeVersion" INTEGER;

ALTER TABLE "ProductionMaterialConsumption"
ADD COLUMN "calculatedQuantity" DECIMAL(14,3),
ADD COLUMN "isOverridden" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "ProductionRecipe" (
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

CREATE TABLE "ProductionRecipeMaterial" (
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

CREATE TABLE "ProductionCostSnapshot" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "productionId" UUID NOT NULL,
  "totalMaterialCost" DECIMAL(14,2) NOT NULL,
  "costPerBrick" DECIMAL(14,4) NOT NULL,
  "materialBreakdown" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductionCostSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductionRecipeMaterial_recipeId_materialId_key" ON "ProductionRecipeMaterial"("recipeId", "materialId");
CREATE UNIQUE INDEX "ProductionCostSnapshot_productionId_key" ON "ProductionCostSnapshot"("productionId");
CREATE INDEX "ProductionRecipe_tenantId_brickSizeId_isActive_idx" ON "ProductionRecipe"("tenantId", "brickSizeId", "isActive");
CREATE INDEX "ProductionRecipe_tenantId_isDefault_idx" ON "ProductionRecipe"("tenantId", "isDefault");
CREATE INDEX "ProductionRecipeMaterial_tenantId_recipeId_idx" ON "ProductionRecipeMaterial"("tenantId", "recipeId");
CREATE INDEX "ProductionCostSnapshot_tenantId_createdAt_idx" ON "ProductionCostSnapshot"("tenantId", "createdAt");

ALTER TABLE "Production"
ADD CONSTRAINT "Production_recipeId_fkey"
FOREIGN KEY ("recipeId") REFERENCES "ProductionRecipe"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ProductionRecipe"
ADD CONSTRAINT "ProductionRecipe_tenantId_fkey"
FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProductionRecipe"
ADD CONSTRAINT "ProductionRecipe_brickSizeId_fkey"
FOREIGN KEY ("brickSizeId") REFERENCES "BrickSize"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProductionRecipeMaterial"
ADD CONSTRAINT "ProductionRecipeMaterial_tenantId_fkey"
FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProductionRecipeMaterial"
ADD CONSTRAINT "ProductionRecipeMaterial_recipeId_fkey"
FOREIGN KEY ("recipeId") REFERENCES "ProductionRecipe"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProductionRecipeMaterial"
ADD CONSTRAINT "ProductionRecipeMaterial_materialId_fkey"
FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProductionRecipeMaterial"
ADD CONSTRAINT "ProductionRecipeMaterial_unitId_fkey"
FOREIGN KEY ("unitId") REFERENCES "Unit"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProductionCostSnapshot"
ADD CONSTRAINT "ProductionCostSnapshot_tenantId_fkey"
FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProductionCostSnapshot"
ADD CONSTRAINT "ProductionCostSnapshot_productionId_fkey"
FOREIGN KEY ("productionId") REFERENCES "Production"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
