-- P2B-05A A03 — tenant logo storage.
-- Tenant references only a randomized storage key; binary content is isolated
-- behind the TenantLogoAsset storage adapter table.
ALTER TABLE "Tenant"
  ADD COLUMN "logoStorageKey" TEXT;

CREATE TABLE "TenantLogoAsset" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "storageKey" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "bytes" BYTEA NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantLogoAsset_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "TenantLogoAsset_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "TenantLogoAsset_storageKey_key"
  ON "TenantLogoAsset"("storageKey");

CREATE INDEX "TenantLogoAsset_tenantId_createdAt_idx"
  ON "TenantLogoAsset"("tenantId", "createdAt");
