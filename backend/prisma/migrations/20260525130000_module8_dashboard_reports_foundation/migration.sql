-- CreateEnum
CREATE TYPE "AlertSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateTable
CREATE TABLE "DashboardCache" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "dashboardType" TEXT NOT NULL,
    "cachePayload" JSONB NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DashboardCache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "plantId" UUID,
    "alertType" TEXT NOT NULL,
    "referenceType" TEXT NOT NULL,
    "referenceId" UUID,
    "message" TEXT NOT NULL,
    "severity" "AlertSeverity" NOT NULL DEFAULT 'MEDIUM',
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedAt" TIMESTAMP(3),
    "resolvedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportExport" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "reportType" TEXT NOT NULL,
    "generatedBy" UUID NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "queryHash" TEXT NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportExport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DashboardCache_tenantId_userId_dashboardType_key" ON "DashboardCache"("tenantId", "userId", "dashboardType");
CREATE INDEX "DashboardCache_tenantId_userId_generatedAt_idx" ON "DashboardCache"("tenantId", "userId", "generatedAt");
CREATE INDEX "DashboardCache_tenantId_dashboardType_expiresAt_idx" ON "DashboardCache"("tenantId", "dashboardType", "expiresAt");

CREATE INDEX "Alert_tenantId_isResolved_createdAt_idx" ON "Alert"("tenantId", "isResolved", "createdAt");
CREATE INDEX "Alert_tenantId_plantId_isResolved_idx" ON "Alert"("tenantId", "plantId", "isResolved");
CREATE INDEX "Alert_tenantId_alertType_createdAt_idx" ON "Alert"("tenantId", "alertType", "createdAt");

CREATE INDEX "ReportExport_tenantId_reportType_generatedAt_idx" ON "ReportExport"("tenantId", "reportType", "generatedAt");
CREATE INDEX "ReportExport_tenantId_generatedBy_generatedAt_idx" ON "ReportExport"("tenantId", "generatedBy", "generatedAt");
CREATE INDEX "ReportExport_tenantId_queryHash_idx" ON "ReportExport"("tenantId", "queryHash");

-- AddForeignKey
ALTER TABLE "DashboardCache" ADD CONSTRAINT "DashboardCache_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DashboardCache" ADD CONSTRAINT "DashboardCache_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Alert" ADD CONSTRAINT "Alert_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_resolvedBy_fkey" FOREIGN KEY ("resolvedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ReportExport" ADD CONSTRAINT "ReportExport_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReportExport" ADD CONSTRAINT "ReportExport_generatedBy_fkey" FOREIGN KEY ("generatedBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
