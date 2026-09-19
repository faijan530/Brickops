-- P2B-05D D06 — immutable Correct Entry lineage.
-- A corrected Production is always a new row and may point to one reversed original.

ALTER TABLE "Production"
  ADD COLUMN "correctionOfProductionId" UUID;

CREATE UNIQUE INDEX "Production_correctionOfProductionId_key"
  ON "Production"("correctionOfProductionId");

ALTER TABLE "Production"
  ADD CONSTRAINT "Production_correctionOfProductionId_fkey"
  FOREIGN KEY ("correctionOfProductionId") REFERENCES "Production"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
