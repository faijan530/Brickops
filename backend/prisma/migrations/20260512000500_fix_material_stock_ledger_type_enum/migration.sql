DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'MaterialStockLedger'
      AND column_name = 'ledgerType'
      AND udt_name = 'MaterialLedgerType'
  ) THEN
    ALTER TABLE "MaterialStockLedger"
    ALTER COLUMN "ledgerType" DROP DEFAULT;

    ALTER TABLE "MaterialStockLedger"
    ALTER COLUMN "ledgerType"
    TYPE "MaterialStockLedgerType"
    USING (
      CASE
        WHEN "ledgerType"::text = 'PURCHASE' THEN 'PURCHASE_IN'::"MaterialStockLedgerType"
        ELSE "ledgerType"::text::"MaterialStockLedgerType"
      END
    );
  END IF;
END $$;
