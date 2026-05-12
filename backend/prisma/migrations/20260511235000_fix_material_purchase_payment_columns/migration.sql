ALTER TABLE "MaterialPurchase"
ADD COLUMN IF NOT EXISTS "paymentDate" TIMESTAMP(3);

ALTER TABLE "MaterialPurchase"
ADD COLUMN IF NOT EXISTS "paymentNotes" TEXT;
