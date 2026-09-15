-- P2A-E13 — Professional Invoice, Billing Profile & Document UX
-- Additive only. Historical monetary values and existing tax snapshots are not recalculated.

CREATE TABLE "BusinessInvoiceProfile" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "plantId" UUID NOT NULL,
    "businessName" TEXT NOT NULL,
    "legalName" TEXT,
    "addressLine1" TEXT NOT NULL,
    "addressLine2" TEXT,
    "city" TEXT NOT NULL,
    "district" TEXT,
    "state" TEXT NOT NULL,
    "stateCode" TEXT,
    "postalCode" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "invoiceTerms" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessInvoiceProfile_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "BusinessInvoiceProfile_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BusinessInvoiceProfile_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "BusinessInvoiceProfile_tenantId_plantId_key"
    ON "BusinessInvoiceProfile"("tenantId", "plantId");
CREATE INDEX "BusinessInvoiceProfile_tenantId_idx"
    ON "BusinessInvoiceProfile"("tenantId");

-- Extend the already-immutable GST V2 sale tax snapshot with professional
-- display identity. Nullable columns preserve all historical rows unchanged.
ALTER TABLE "SaleTaxSnapshot"
    ADD COLUMN IF NOT EXISTS "sellerBusinessName" TEXT,
    ADD COLUMN IF NOT EXISTS "sellerPhone" TEXT,
    ADD COLUMN IF NOT EXISTS "sellerEmail" TEXT,
    ADD COLUMN IF NOT EXISTS "sellerState" TEXT,
    ADD COLUMN IF NOT EXISTS "sellerPostalCode" TEXT,
    ADD COLUMN IF NOT EXISTS "invoiceTerms" TEXT,
    ADD COLUMN IF NOT EXISTS "buyerMobile" TEXT,
    ADD COLUMN IF NOT EXISTS "buyerEmail" TEXT,
    ADD COLUMN IF NOT EXISTS "buyerState" TEXT,
    ADD COLUMN IF NOT EXISTS "buyerPostalCode" TEXT;

COMMENT ON TABLE "BusinessInvoiceProfile" IS
    'P2A-E13 tenant/plant profile used to prepare new customer-facing invoices. Issued invoices must render from immutable snapshot data.';
COMMENT ON COLUMN "SaleTaxSnapshot"."sellerBusinessName" IS
    'Immutable display/business name captured at sale confirmation time.';
COMMENT ON COLUMN "SaleTaxSnapshot"."invoiceTerms" IS
    'Immutable invoice terms/footer captured at sale confirmation time.';
