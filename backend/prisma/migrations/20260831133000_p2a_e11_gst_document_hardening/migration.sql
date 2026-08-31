-- P2A-E11 hardening: make the persisted tax document classification fail-closed.
-- This remains additive for historical invoices because only GST V2 snapshot rows are affected.

ALTER TABLE "SaleTaxSnapshot"
  ADD CONSTRAINT "SaleTaxSnapshot_document_type_check"
  CHECK ("documentType" IN ('TAX_INVOICE', 'BILL_OF_SUPPLY', 'NON_GST_INVOICE'));

ALTER TABLE "GstRegistration"
  DROP CONSTRAINT IF EXISTS "GstRegistration_gstin_check";
ALTER TABLE "GstRegistration"
  ADD CONSTRAINT "GstRegistration_gstin_check"
  CHECK ("gstin" IS NULL OR "gstin" ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$');

CREATE OR REPLACE FUNCTION brickops_refresh_gst_document_type()
RETURNS TRIGGER AS $$
DECLARE
  v_invoice_type TEXT;
BEGIN
  SELECT "invoiceType"::text INTO v_invoice_type
  FROM "Sale"
  WHERE "id" = NEW."saleId" AND "tenantId" = NEW."tenantId";

  IF v_invoice_type IS NULL THEN
    RAISE EXCEPTION 'P2AE11_SALE_NOT_FOUND_FOR_TAX_SNAPSHOT';
  END IF;

  IF v_invoice_type = 'GST' AND NEW."taxability" = 'NON_GST' THEN
    RAISE EXCEPTION 'P2AE11_NON_GST_ITEM_ON_GST_INVOICE';
  END IF;

  UPDATE "SaleTaxSnapshot"
  SET "documentType" = CASE
    WHEN v_invoice_type <> 'GST' THEN 'NON_GST_INVOICE'
    WHEN EXISTS (
      SELECT 1 FROM "SaleTaxLineSnapshot" l
      WHERE l."saleId" = NEW."saleId" AND l."tenantId" = NEW."tenantId" AND l."taxability" = 'TAXABLE'
    ) THEN 'TAX_INVOICE'
    ELSE 'BILL_OF_SUPPLY'
  END
  WHERE "saleId" = NEW."saleId" AND "tenantId" = NEW."tenantId";

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "SaleTaxLineSnapshot_refresh_document_type" ON "SaleTaxLineSnapshot";
CREATE TRIGGER "SaleTaxLineSnapshot_refresh_document_type"
AFTER INSERT ON "SaleTaxLineSnapshot"
FOR EACH ROW EXECUTE FUNCTION brickops_refresh_gst_document_type();
