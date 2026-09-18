DO $$
BEGIN
  CREATE TYPE "NotificationOutboxStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "NotificationOutbox" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "eventCode" TEXT NOT NULL,
  "aggregateType" TEXT NOT NULL,
  "aggregateId" TEXT NOT NULL,
  "payload" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "status" "NotificationOutboxStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  "dedupeKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "NotificationOutbox_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "NotificationOutbox_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "NotificationOutbox_tenantId_dedupeKey_key"
  ON "NotificationOutbox"("tenantId", "dedupeKey");

CREATE INDEX IF NOT EXISTS "NotificationOutbox_status_availableAt_idx"
  ON "NotificationOutbox"("status", "availableAt");

CREATE INDEX IF NOT EXISTS "NotificationOutbox_tenantId_status_availableAt_idx"
  ON "NotificationOutbox"("tenantId", "status", "availableAt");

CREATE INDEX IF NOT EXISTS "NotificationOutbox_tenantId_aggregateType_aggregateId_idx"
  ON "NotificationOutbox"("tenantId", "aggregateType", "aggregateId");
