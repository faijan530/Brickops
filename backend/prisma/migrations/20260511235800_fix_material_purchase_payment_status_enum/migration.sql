DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'MaterialPurchase'
      AND column_name = 'paymentStatus'
      AND udt_name = 'PaymentStatus'
  ) THEN
    ALTER TABLE "MaterialPurchase"
    ALTER COLUMN "paymentStatus" DROP DEFAULT;

    ALTER TABLE "MaterialPurchase"
    ALTER COLUMN "paymentStatus"
    TYPE "MaterialPurchasePaymentStatus"
    USING (
      CASE
        WHEN "paymentStatus"::text = 'UNPAID' THEN 'DUE'::"MaterialPurchasePaymentStatus"
        ELSE "paymentStatus"::text::"MaterialPurchasePaymentStatus"
      END
    );

    ALTER TABLE "MaterialPurchase"
    ALTER COLUMN "paymentStatus" SET DEFAULT 'DUE'::"MaterialPurchasePaymentStatus";
  END IF;
END $$;
