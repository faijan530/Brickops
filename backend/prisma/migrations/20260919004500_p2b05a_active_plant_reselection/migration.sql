-- P2B-05A A05 — explicit active-plant reselection state.
ALTER TABLE "Session"
  ADD COLUMN "plantReselectionRequired" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "Session_tenantId_activePlantId_status_idx"
  ON "Session"("tenantId", "activePlantId", "status");
