-- P2A-05 notification dedupe alignment.
-- The original migration used a partial unique index. This corrective migration keeps
-- already-applied migration history immutable while making the final database shape
-- compatible with Prisma @@unique and ON CONFLICT ("tenantId", "dedupeKey").

DROP INDEX IF EXISTS "Notification_tenantId_dedupeKey_key";
CREATE UNIQUE INDEX "Notification_tenantId_dedupeKey_key"
  ON "Notification"("tenantId", "dedupeKey");
