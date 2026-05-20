-- Enforce hard non-negative available finished stock invariant at DB level.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'FinishedGoodsStock'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'FinishedGoodsStock_availableQuantity_non_negative'
  ) THEN
    ALTER TABLE "FinishedGoodsStock"
      ADD CONSTRAINT "FinishedGoodsStock_availableQuantity_non_negative"
      CHECK ("availableQuantity" >= 0);
  END IF;
END $$;
