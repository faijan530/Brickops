DO $$
BEGIN
  CREATE TYPE "NotificationChannel" AS ENUM ('PUSH', 'EMAIL', 'SMS', 'WHATSAPP');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'DELIVERED', 'FAILED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "NotificationOutbox"
  ADD COLUMN IF NOT EXISTS "lastErrorCode" TEXT;

CREATE TABLE IF NOT EXISTS "NotificationDelivery" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "outboxId" UUID NOT NULL,
  "notificationId" UUID,
  "userId" UUID,
  "channel" "NotificationChannel" NOT NULL,
  "destinationMasked" TEXT,
  "templateCode" TEXT,
  "locale" TEXT,
  "status" "NotificationDeliveryStatus" NOT NULL DEFAULT 'PENDING',
  "provider" TEXT NOT NULL,
  "providerMessageId" TEXT,
  "attemptCount" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3),
  "lastAttemptAt" TIMESTAMP(3),
  "lastErrorCode" TEXT,
  "sentAt" TIMESTAMP(3),
  "deliveredAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "NotificationDelivery_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "NotificationDelivery_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "NotificationDelivery_outboxId_fkey"
    FOREIGN KEY ("outboxId") REFERENCES "NotificationOutbox"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "NotificationDelivery_notificationId_fkey"
    FOREIGN KEY ("notificationId") REFERENCES "Notification"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "NotificationDelivery_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "NotificationDelivery_outboxId_userId_channel_key"
  ON "NotificationDelivery"("outboxId", "userId", "channel");

CREATE INDEX IF NOT EXISTS "NotificationDelivery_status_nextAttemptAt_idx"
  ON "NotificationDelivery"("status", "nextAttemptAt");

CREATE INDEX IF NOT EXISTS "NotificationDelivery_tenantId_status_nextAttemptAt_idx"
  ON "NotificationDelivery"("tenantId", "status", "nextAttemptAt");

CREATE INDEX IF NOT EXISTS "NotificationDelivery_tenantId_userId_createdAt_idx"
  ON "NotificationDelivery"("tenantId", "userId", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "NotificationDelivery_notificationId_idx"
  ON "NotificationDelivery"("notificationId");
