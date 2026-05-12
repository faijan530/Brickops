ALTER TABLE "MaterialPurchase"
ADD COLUMN IF NOT EXISTS "paymentMethod" "VendorPaymentMethod";
