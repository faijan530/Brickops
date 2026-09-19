-- P2B-05D D03 — explicit Production-linked labour + historical direct-cost snapshot fields.
-- Existing LabourWorkEntry and ProductionCostSnapshot rows remain valid; all new
-- columns are nullable and there is no historical cost backfill.

ALTER TABLE "LabourWorkEntry"
  ADD COLUMN "productionId" UUID;

CREATE INDEX "LabourWorkEntry_tenantId_productionId_idx"
  ON "LabourWorkEntry"("tenantId", "productionId");

ALTER TABLE "LabourWorkEntry"
  ADD CONSTRAINT "LabourWorkEntry_productionId_fkey"
  FOREIGN KEY ("productionId") REFERENCES "Production"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ProductionCostSnapshot"
  ADD COLUMN "labourCost" DECIMAL(14,2),
  ADD COLUMN "directExpenseCost" DECIMAL(14,2),
  ADD COLUMN "totalDirectCost" DECIMAL(14,2),
  ADD COLUMN "directCostPerBrick" DECIMAL(14,4),
  ADD COLUMN "labourBreakdown" JSONB,
  ADD COLUMN "directExpenseBreakdown" JSONB,
  ADD COLUMN "calculationVersion" INTEGER,
  ADD COLUMN "costCoverage" TEXT;
