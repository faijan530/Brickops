DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'VendorPayment') THEN
    ALTER TABLE "VendorPayment" ADD COLUMN IF NOT EXISTS "paymentDate" TIMESTAMP(3);
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'VendorPayment' AND column_name = 'paidAt') THEN
      UPDATE "VendorPayment" SET "paymentDate" = COALESCE("paymentDate", "paidAt");
    END IF;
    CREATE INDEX IF NOT EXISTS "VendorPayment_tenantId_vendorId_paymentDate_idx" ON "VendorPayment"("tenantId", "vendorId", "paymentDate");
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'VendorAccountSummary') THEN
    ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "currentOutstanding" DECIMAL(14,2) NOT NULL DEFAULT 0;
    ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "lastPaymentDate" TIMESTAMP(3);
    ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "lastPurchaseDate" TIMESTAMP(3);
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'VendorAccountSummary' AND column_name = 'pendingBalance') THEN
      UPDATE "VendorAccountSummary" SET "currentOutstanding" = COALESCE("pendingBalance", 0) WHERE "currentOutstanding" = 0;
    END IF;
    CREATE INDEX IF NOT EXISTS "VendorAccountSummary_tenantId_currentOutstanding_idx" ON "VendorAccountSummary"("tenantId", "currentOutstanding");
  END IF;
END $$;
