ALTER TABLE "VendorPayment" ADD COLUMN IF NOT EXISTS "paymentDate" TIMESTAMP(3);
UPDATE "VendorPayment" SET "paymentDate" = COALESCE("paymentDate", "paidAt");

ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "currentOutstanding" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "lastPaymentDate" TIMESTAMP(3);
ALTER TABLE "VendorAccountSummary" ADD COLUMN IF NOT EXISTS "lastPurchaseDate" TIMESTAMP(3);
UPDATE "VendorAccountSummary" SET "currentOutstanding" = COALESCE("pendingBalance", 0) WHERE "currentOutstanding" = 0;

CREATE INDEX IF NOT EXISTS "VendorPayment_tenantId_vendorId_paymentDate_idx" ON "VendorPayment"("tenantId", "vendorId", "paymentDate");
CREATE INDEX IF NOT EXISTS "VendorAccountSummary_tenantId_currentOutstanding_idx" ON "VendorAccountSummary"("tenantId", "currentOutstanding");
