-- P2C-12: additive multi-plant responsibility and audit plant context.
-- Existing plants/audit rows remain valid because both new columns are nullable.

ALTER TABLE "Plant"
ADD COLUMN "responsibleUserId" UUID;

ALTER TABLE "AuditLog"
ADD COLUMN "plantId" UUID;

CREATE INDEX "Plant_tenantId_responsibleUserId_idx"
ON "Plant"("tenantId", "responsibleUserId");

CREATE INDEX "AuditLog_tenantId_plantId_createdAt_idx"
ON "AuditLog"("tenantId", "plantId", "createdAt");

ALTER TABLE "Plant"
ADD CONSTRAINT "Plant_responsibleUserId_fkey"
FOREIGN KEY ("responsibleUserId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AuditLog"
ADD CONSTRAINT "AuditLog_plantId_fkey"
FOREIGN KEY ("plantId") REFERENCES "Plant"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
