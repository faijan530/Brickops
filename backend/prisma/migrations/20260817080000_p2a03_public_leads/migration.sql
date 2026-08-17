-- P2A-03: Public marketing lead capture
-- PublicLead is platform/public data and is deliberately not attached to a tenant.
-- It lives in a dedicated PostgreSQL schema so tenant Prisma migrations remain isolated.

CREATE SCHEMA IF NOT EXISTS "marketing";

CREATE TABLE "marketing"."PublicLead" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "businessName" TEXT,
    "cityDistrict" TEXT,
    "state" TEXT,
    "numberOfPlants" INTEGER,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "sourcePage" TEXT NOT NULL,
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "referrer" TEXT,
    "consent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PublicLead_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PublicLead_status_check" CHECK ("status" IN ('NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'CLOSED')),
    CONSTRAINT "PublicLead_numberOfPlants_check" CHECK ("numberOfPlants" IS NULL OR ("numberOfPlants" >= 1 AND "numberOfPlants" <= 100))
);

CREATE INDEX "PublicLead_status_createdAt_idx" ON "marketing"."PublicLead"("status", "createdAt");
CREATE INDEX "PublicLead_mobile_createdAt_idx" ON "marketing"."PublicLead"("mobile", "createdAt");
CREATE INDEX "PublicLead_sourcePage_createdAt_idx" ON "marketing"."PublicLead"("sourcePage", "createdAt");
