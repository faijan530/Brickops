DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'MaterialAdjustmentType') THEN
    BEGIN
      ALTER TYPE "MaterialAdjustmentType" ADD VALUE IF NOT EXISTS 'INCREMENT';
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER TYPE "MaterialAdjustmentType" ADD VALUE IF NOT EXISTS 'DECREMENT';
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
