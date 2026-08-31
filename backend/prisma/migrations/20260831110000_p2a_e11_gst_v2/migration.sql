-- P2A-E11 — GST V2, Production-Ready GST & Non-GST Billing
-- Additive only: historical Sale, InvoiceSnapshot, ledger, stock and payment rows are not rewritten.

CREATE TABLE IF NOT EXISTS "GstRegistration" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "gstRegistered" BOOLEAN NOT NULL DEFAULT true,
  "gstin" VARCHAR(15),
  "legalName" VARCHAR(200) NOT NULL,
  "tradeName" VARCHAR(200),
  "address" TEXT,
  "stateCode" VARCHAR(2) NOT NULL,
  "brickTaxScheme" VARCHAR(40),
  "defaultBrickHsnCode" VARCHAR(8),
  "defaultBrickGstRate" DECIMAL(5,2),
  "effectiveFrom" DATE NOT NULL,
  "effectiveTo" DATE,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GstRegistration_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GstRegistration_tenant_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "GstRegistration_plant_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "GstRegistration_rate_check" CHECK ("defaultBrickGstRate" IS NULL OR ("defaultBrickGstRate" >= 0 AND "defaultBrickGstRate" <= 100)),
  CONSTRAINT "GstRegistration_dates_check" CHECK ("effectiveTo" IS NULL OR "effectiveTo" >= "effectiveFrom"),
  CONSTRAINT "GstRegistration_gstin_check" CHECK ("gstin" IS NULL OR "gstin" ~ '^[0-9]{2}[0-9A-Z]{13}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS "GstRegistration_active_plant_key"
  ON "GstRegistration" ("tenantId", "plantId")
  WHERE "isActive" = true AND "effectiveTo" IS NULL;
CREATE INDEX IF NOT EXISTS "GstRegistration_tenant_plant_effective_idx"
  ON "GstRegistration" ("tenantId", "plantId", "effectiveFrom", "effectiveTo");

CREATE TABLE IF NOT EXISTS "ItemTaxProfile" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "itemType" VARCHAR(20) NOT NULL,
  "brickSizeId" UUID,
  "materialId" UUID,
  "hsnCode" VARCHAR(8) NOT NULL,
  "taxability" VARCHAR(20) NOT NULL DEFAULT 'TAXABLE',
  "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "effectiveFrom" DATE NOT NULL,
  "effectiveTo" DATE,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sourceNote" TEXT,
  "createdBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ItemTaxProfile_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ItemTaxProfile_tenant_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ItemTaxProfile_brick_fkey" FOREIGN KEY ("brickSizeId") REFERENCES "BrickSize"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ItemTaxProfile_material_fkey" FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ItemTaxProfile_type_check" CHECK ("itemType" IN ('FINISHED_GOOD','MATERIAL')),
  CONSTRAINT "ItemTaxProfile_taxability_check" CHECK ("taxability" IN ('TAXABLE','EXEMPT','NIL_RATED','NON_GST')),
  CONSTRAINT "ItemTaxProfile_rate_check" CHECK ("gstRate" >= 0 AND "gstRate" <= 100),
  CONSTRAINT "ItemTaxProfile_dates_check" CHECK ("effectiveTo" IS NULL OR "effectiveTo" >= "effectiveFrom"),
  CONSTRAINT "ItemTaxProfile_ref_check" CHECK (
    ("itemType" = 'FINISHED_GOOD' AND "brickSizeId" IS NOT NULL AND "materialId" IS NULL)
    OR
    ("itemType" = 'MATERIAL' AND "materialId" IS NOT NULL AND "brickSizeId" IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS "ItemTaxProfile_brick_effective_idx"
  ON "ItemTaxProfile" ("tenantId", "brickSizeId", "effectiveFrom", "effectiveTo")
  WHERE "brickSizeId" IS NOT NULL AND "isActive" = true;
CREATE INDEX IF NOT EXISTS "ItemTaxProfile_material_effective_idx"
  ON "ItemTaxProfile" ("tenantId", "materialId", "effectiveFrom", "effectiveTo")
  WHERE "materialId" IS NOT NULL AND "isActive" = true;

CREATE TABLE IF NOT EXISTS "SaleTaxSnapshot" (
  "saleId" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "taxEngineVersion" VARCHAR(20) NOT NULL DEFAULT 'GST_V2',
  "documentType" VARCHAR(30) NOT NULL,
  "pricingTaxMode" VARCHAR(30) NOT NULL DEFAULT 'EXCLUSIVE_OF_TAX',
  "sellerGstin" VARCHAR(15),
  "sellerLegalName" VARCHAR(200),
  "sellerAddress" TEXT,
  "sellerStateCode" VARCHAR(2),
  "buyerGstin" VARCHAR(15),
  "buyerName" VARCHAR(200),
  "buyerAddress" TEXT,
  "buyerStateCode" VARCHAR(2),
  "placeOfSupplyStateCode" VARCHAR(2),
  "taxableValue" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "cgstAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "sgstAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "igstAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "totalTaxAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "roundOff" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SaleTaxSnapshot_pkey" PRIMARY KEY ("saleId"),
  CONSTRAINT "SaleTaxSnapshot_sale_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SaleTaxSnapshot_tenant_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SaleTaxSnapshot_engine_check" CHECK ("taxEngineVersion" = 'GST_V2'),
  CONSTRAINT "SaleTaxSnapshot_pricing_check" CHECK ("pricingTaxMode" IN ('EXCLUSIVE_OF_TAX','INCLUSIVE_OF_TAX'))
);
CREATE INDEX IF NOT EXISTS "SaleTaxSnapshot_tenant_idx" ON "SaleTaxSnapshot" ("tenantId", "createdAt");

CREATE TABLE IF NOT EXISTS "SaleTaxLineSnapshot" (
  "id" UUID NOT NULL,
  "saleId" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "lineIndex" INTEGER NOT NULL,
  "itemType" VARCHAR(20) NOT NULL,
  "brickSizeId" UUID,
  "materialId" UUID,
  "itemName" VARCHAR(200) NOT NULL,
  "hsnCode" VARCHAR(8),
  "taxability" VARCHAR(20) NOT NULL,
  "quantity" DECIMAL(18,3) NOT NULL,
  "rate" DECIMAL(18,4) NOT NULL,
  "lineAmount" DECIMAL(18,2) NOT NULL,
  "taxableValue" DECIMAL(18,2) NOT NULL,
  "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "cgstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "cgstAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "sgstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "sgstAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "igstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "igstAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "taxAmount" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SaleTaxLineSnapshot_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SaleTaxLineSnapshot_sale_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SaleTaxLineSnapshot_tenant_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SaleTaxLineSnapshot_brick_fkey" FOREIGN KEY ("brickSizeId") REFERENCES "BrickSize"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "SaleTaxLineSnapshot_material_fkey" FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "SaleTaxLineSnapshot_type_check" CHECK ("itemType" IN ('FINISHED_GOOD','MATERIAL')),
  CONSTRAINT "SaleTaxLineSnapshot_taxability_check" CHECK ("taxability" IN ('TAXABLE','EXEMPT','NIL_RATED','NON_GST')),
  CONSTRAINT "SaleTaxLineSnapshot_rate_check" CHECK ("gstRate" >= 0 AND "gstRate" <= 100)
);
CREATE UNIQUE INDEX IF NOT EXISTS "SaleTaxLineSnapshot_sale_line_key" ON "SaleTaxLineSnapshot" ("saleId", "lineIndex");
CREATE INDEX IF NOT EXISTS "SaleTaxLineSnapshot_tenant_hsn_idx" ON "SaleTaxLineSnapshot" ("tenantId", "hsnCode", "createdAt");

-- Intentionally no UPDATE/backfill of Sale or InvoiceSnapshot.
-- Existing rows are legacy by absence of SaleTaxSnapshot; their historical amounts remain byte-for-byte untouched.