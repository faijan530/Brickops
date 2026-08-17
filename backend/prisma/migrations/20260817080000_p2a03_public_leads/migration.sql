-- P2A-03: Public marketing lead capture
-- PublicLead is platform/public data and is deliberately not attached to a tenant.

CREATE TYPE "PublicLeadStatus" AS ENUM ('NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'CLOSED');

CREATE TABLE "PublicLead" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "businessName" TEXT,
    "cityDistrict" TEXT,
    "state" TEXT,
    "numberOfPlants" INTEGER,
    "message" TEXT,
    "status" "PublicLeadStatus" NOT NULL DEFAULT 'NEW',
    "sourcePage" TEXT NOT NULL,
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "referrer" TEXT,
    "consent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PublicLead_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PublicLead_status_createdAt_idx" ON "PublicLead"("status", "createdAt");
CREATE INDEX "PublicLead_mobile_createdAt_idx" ON "PublicLead"("mobile", "createdAt");
CREATE INDEX "PublicLead_sourcePage_createdAt_idx" ON "PublicLead"("sourcePage", "createdAt");
