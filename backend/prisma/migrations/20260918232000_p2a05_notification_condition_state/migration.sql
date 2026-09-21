DO $$
BEGIN
  CREATE TYPE "NotificationConditionStatus" AS ENUM ('ACTIVE', 'CLEARED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "NotificationConditionState" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID,
  "conditionType" TEXT NOT NULL,
  "referenceType" TEXT NOT NULL,
  "referenceId" UUID NOT NULL,
  "status" "NotificationConditionStatus" NOT NULL DEFAULT 'CLEARED',
  "occurrence" INTEGER NOT NULL DEFAULT 0,
  "fingerprint" TEXT,
  "activatedAt" TIMESTAMP(3),
  "clearedAt" TIMESTAMP(3),
  "lastEvaluatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "NotificationConditionState_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "NotificationConditionState_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "NotificationConditionState_plantId_fkey"
    FOREIGN KEY ("plantId") REFERENCES "Plant"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "NotificationConditionState_tenantId_conditionType_referenceType_referenceId_key"
  ON "NotificationConditionState"("tenantId", "conditionType", "referenceType", "referenceId");

CREATE INDEX IF NOT EXISTS "NotificationConditionState_conditionType_status_lastEvaluatedAt_idx"
  ON "NotificationConditionState"("conditionType", "status", "lastEvaluatedAt");

CREATE INDEX IF NOT EXISTS "NotificationConditionState_tenantId_status_lastEvaluatedAt_idx"
  ON "NotificationConditionState"("tenantId", "status", "lastEvaluatedAt");

CREATE INDEX IF NOT EXISTS "NotificationConditionState_tenantId_plantId_conditionType_status_idx"
  ON "NotificationConditionState"("tenantId", "plantId", "conditionType", "status");
