-- P2B-05D D00 — additive plant-scoped Production Machine / Shift masters.
-- No existing Production rows are changed or backfilled.

CREATE TABLE "ProductionMachine" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT,
  "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),

  CONSTRAINT "ProductionMachine_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProductionShift" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "startTime" TEXT,
  "endTime" TEXT,
  "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),

  CONSTRAINT "ProductionShift_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductionMachine_tenantId_plantId_name_key"
  ON "ProductionMachine"("tenantId", "plantId", "name");

CREATE UNIQUE INDEX "ProductionMachine_tenantId_plantId_code_key"
  ON "ProductionMachine"("tenantId", "plantId", "code");

CREATE INDEX "ProductionMachine_tenantId_plantId_status_idx"
  ON "ProductionMachine"("tenantId", "plantId", "status");

CREATE UNIQUE INDEX "ProductionShift_tenantId_plantId_name_key"
  ON "ProductionShift"("tenantId", "plantId", "name");

CREATE INDEX "ProductionShift_tenantId_plantId_status_idx"
  ON "ProductionShift"("tenantId", "plantId", "status");

ALTER TABLE "ProductionMachine"
  ADD CONSTRAINT "ProductionMachine_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProductionMachine"
  ADD CONSTRAINT "ProductionMachine_plantId_fkey"
  FOREIGN KEY ("plantId") REFERENCES "Plant"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProductionShift"
  ADD CONSTRAINT "ProductionShift_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProductionShift"
  ADD CONSTRAINT "ProductionShift_plantId_fkey"
  FOREIGN KEY ("plantId") REFERENCES "Plant"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
