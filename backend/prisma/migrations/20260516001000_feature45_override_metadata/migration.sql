-- Feature 4/5 non-breaking extension: override metadata on production material consumption
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'ProductionMaterialConsumption'
  ) THEN
    ALTER TABLE "ProductionMaterialConsumption"
      ADD COLUMN IF NOT EXISTS "overrideReason" TEXT,
      ADD COLUMN IF NOT EXISTS "overrideActorId" UUID,
      ADD COLUMN IF NOT EXISTS "overrideTimestamp" TIMESTAMP(3);

    IF NOT EXISTS (
      SELECT 1
      FROM information_schema.table_constraints
      WHERE constraint_name = 'ProductionMaterialConsumption_overrideActorId_fkey'
        AND table_name = 'ProductionMaterialConsumption'
    ) THEN
      ALTER TABLE "ProductionMaterialConsumption"
        ADD CONSTRAINT "ProductionMaterialConsumption_overrideActorId_fkey"
        FOREIGN KEY ("overrideActorId") REFERENCES "User"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    CREATE INDEX IF NOT EXISTS "ProductionMaterialConsumption_overrideActorId_idx"
      ON "ProductionMaterialConsumption"("overrideActorId");
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'ProductionMaterialConsumption'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND indexname = 'ProductionMaterialConsumption_overrideActorId_idx'
  ) THEN
    EXECUTE 'CREATE INDEX "ProductionMaterialConsumption_overrideActorId_idx" ON "ProductionMaterialConsumption"("overrideActorId")';
  END IF;
END $$;
