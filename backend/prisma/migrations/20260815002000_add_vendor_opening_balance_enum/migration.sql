-- Add vendor opening balance ledger type for production databases that were missing it.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'VendorLedgerEntryType'
      AND e.enumlabel = 'OPENING_BALANCE'
  ) THEN
    ALTER TYPE "VendorLedgerEntryType" ADD VALUE 'OPENING_BALANCE';
  END IF;
END $$;
