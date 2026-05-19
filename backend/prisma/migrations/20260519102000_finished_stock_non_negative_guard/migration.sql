-- Enforce hard non-negative available finished stock invariant at DB level.
ALTER TABLE "FinishedGoodsStock"
  ADD CONSTRAINT "FinishedGoodsStock_availableQuantity_non_negative"
  CHECK ("availableQuantity" >= 0);
