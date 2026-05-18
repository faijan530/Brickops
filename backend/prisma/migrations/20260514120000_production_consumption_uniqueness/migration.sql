DO $$
BEGIN
  IF to_regclass('"ProductionMaterialConsumption"') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM pg_constraint
       WHERE conname = 'ProductionMaterialConsumption_productionId_materialId_key'
     )
     AND to_regclass('"ProductionMaterialConsumption_productionId_materialId_key"') IS NULL
     AND to_regclass('ProductionMaterialConsumption_productionId_materialId_key') IS NULL
  THEN
    ALTER TABLE "ProductionMaterialConsumption"
      ADD CONSTRAINT "ProductionMaterialConsumption_productionId_materialId_key"
      UNIQUE ("productionId", "materialId");
  END IF;
END $$;

