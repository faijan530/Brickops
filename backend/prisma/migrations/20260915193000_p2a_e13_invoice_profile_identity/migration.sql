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

-- Capture professional identity at the same transactional instant as the
-- existing SaleTaxSnapshot INSERT. This deliberately applies to GST and
-- NON_GST GST_V2 sales, so profile/customer edits made later cannot rewrite
-- an already-issued document.
CREATE OR REPLACE FUNCTION "capture_p2a_e13_invoice_identity"()
RETURNS TRIGGER AS $$
DECLARE
    sale_row RECORD;
    tenant_row RECORD;
    plant_row RECORD;
    customer_row RECORD;
    profile_row RECORD;
    registration_row RECORD;
    profile_address TEXT;
BEGIN
    SELECT "plantId", "customerId", "salesDate"
      INTO sale_row
      FROM "Sale"
     WHERE "id" = NEW."saleId"
       AND "tenantId" = NEW."tenantId"
     LIMIT 1;

    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    SELECT "businessName", "gstin"
      INTO tenant_row
      FROM "Tenant"
     WHERE "id" = NEW."tenantId"
     LIMIT 1;

    SELECT "name", "address", "state", "district", "mobile"
      INTO plant_row
      FROM "Plant"
     WHERE "id" = sale_row."plantId"
       AND "tenantId" = NEW."tenantId"
     LIMIT 1;

    -- billingAddress is an additive GST V2 column. Buyer state code is already
    -- calculated and persisted by the GST V2 tax service; do not depend on a
    -- non-existent Customer.billingStateCode column here.
    SELECT "name", "mobile", "gstin", "address", "state", "billingAddress"
      INTO customer_row
      FROM "Customer"
     WHERE "id" = sale_row."customerId"
       AND "tenantId" = NEW."tenantId"
     LIMIT 1;

    SELECT *
      INTO profile_row
      FROM "BusinessInvoiceProfile"
     WHERE "tenantId" = NEW."tenantId"
       AND "plantId" = sale_row."plantId"
     LIMIT 1;

    SELECT "gstin", "legalName", "tradeName", "address", "stateCode"
      INTO registration_row
      FROM "GstRegistration"
     WHERE "tenantId" = NEW."tenantId"
       AND "plantId" = sale_row."plantId"
       AND "isActive" = true
       AND "effectiveFrom" <= sale_row."salesDate"::date
       AND ("effectiveTo" IS NULL OR "effectiveTo" >= sale_row."salesDate"::date)
     ORDER BY "effectiveFrom" DESC, "createdAt" DESC
     LIMIT 1;

    profile_address := NULLIF(
        concat_ws(', ',
            NULLIF(profile_row."addressLine1", ''),
            NULLIF(profile_row."addressLine2", ''),
            NULLIF(profile_row."city", ''),
            NULLIF(profile_row."district", ''),
            NULLIF(profile_row."state", ''),
            NULLIF(profile_row."postalCode", '')
        ),
        ''
    );

    NEW."sellerBusinessName" := COALESCE(
        NULLIF(profile_row."businessName", ''),
        NULLIF(registration_row."tradeName", ''),
        NULLIF(registration_row."legalName", ''),
        tenant_row."businessName"
    );
    NEW."sellerLegalName" := COALESCE(
        NEW."sellerLegalName",
        NULLIF(profile_row."legalName", ''),
        NULLIF(registration_row."legalName", ''),
        tenant_row."businessName"
    );
    NEW."sellerAddress" := COALESCE(
        NEW."sellerAddress",
        profile_address,
        registration_row."address",
        plant_row."address"
    );
    NEW."sellerGstin" := COALESCE(NEW."sellerGstin", registration_row."gstin", tenant_row."gstin");
    NEW."sellerStateCode" := COALESCE(NEW."sellerStateCode", profile_row."stateCode", registration_row."stateCode");
    NEW."sellerPhone" := COALESCE(profile_row."phone", plant_row."mobile");
    NEW."sellerEmail" := profile_row."email";
    NEW."sellerState" := COALESCE(profile_row."state", plant_row."state");
    NEW."sellerPostalCode" := profile_row."postalCode";
    NEW."invoiceTerms" := profile_row."invoiceTerms";

    NEW."buyerName" := COALESCE(NEW."buyerName", customer_row."name");
    NEW."buyerGstin" := COALESCE(NEW."buyerGstin", customer_row."gstin");
    NEW."buyerAddress" := COALESCE(NEW."buyerAddress", customer_row."billingAddress", customer_row."address");
    -- Preserve the buyerStateCode calculated by GST V2. For old/legacy paths
    -- where it is absent, GSTIN still gives us a deterministic state-code fallback.
    NEW."buyerStateCode" := COALESCE(
        NEW."buyerStateCode",
        CASE
            WHEN customer_row."gstin" ~ '^[0-9]{2}' THEN substring(customer_row."gstin" FROM 1 FOR 2)
            ELSE NULL
        END
    );
    NEW."buyerMobile" := customer_row."mobile";
    NEW."buyerState" := customer_row."state";

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "SaleTaxSnapshot_p2a_e13_identity" ON "SaleTaxSnapshot";
CREATE TRIGGER "SaleTaxSnapshot_p2a_e13_identity"
BEFORE INSERT ON "SaleTaxSnapshot"
FOR EACH ROW
EXECUTE FUNCTION "capture_p2a_e13_invoice_identity"();

COMMENT ON TABLE "BusinessInvoiceProfile" IS
    'P2A-E13 tenant/plant profile used to prepare new customer-facing invoices. Issued invoices render from immutable snapshot data.';
COMMENT ON COLUMN "SaleTaxSnapshot"."sellerBusinessName" IS
    'Immutable display/business name captured at sale confirmation time.';
COMMENT ON COLUMN "SaleTaxSnapshot"."invoiceTerms" IS
    'Immutable invoice terms/footer captured at sale confirmation time.';
