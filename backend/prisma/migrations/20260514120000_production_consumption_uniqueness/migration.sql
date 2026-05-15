ALTER TABLE "ProductionMaterialConsumption"
ADD CONSTRAINT "ProductionMaterialConsumption_productionId_materialId_key"
UNIQUE ("productionId", "materialId");

