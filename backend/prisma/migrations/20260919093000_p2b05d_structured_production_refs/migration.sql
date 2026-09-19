-- P2B-05D D01 — additive structured production references.
-- Existing Production rows remain valid: every new field is nullable and the
-- legacy free-text "shift" column is preserved unchanged.

ALTER TABLE "Production"
  ADD COLUMN "machineId" UUID,
  ADD COLUMN "machineName" TEXT,
  ADD COLUMN "shiftId" UUID,
  ADD COLUMN "shiftName" TEXT,
  ADD COLUMN "supervisorUserId" UUID,
  ADD COLUMN "supervisorName" TEXT,
  ADD COLUMN "plannedQuantity" DECIMAL(14,0);

CREATE INDEX "Production_tenantId_machineId_idx"
  ON "Production"("tenantId", "machineId");

CREATE INDEX "Production_tenantId_shiftId_idx"
  ON "Production"("tenantId", "shiftId");

CREATE INDEX "Production_tenantId_supervisorUserId_idx"
  ON "Production"("tenantId", "supervisorUserId");

ALTER TABLE "Production"
  ADD CONSTRAINT "Production_machineId_fkey"
  FOREIGN KEY ("machineId") REFERENCES "ProductionMachine"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Production"
  ADD CONSTRAINT "Production_shiftId_fkey"
  FOREIGN KEY ("shiftId") REFERENCES "ProductionShift"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Production"
  ADD CONSTRAINT "Production_supervisorUserId_fkey"
  FOREIGN KEY ("supervisorUserId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
