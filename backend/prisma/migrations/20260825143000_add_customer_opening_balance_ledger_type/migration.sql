-- Production-safe schema reconciliation for customer opening balances.
-- The application already writes CustomerLedgerEntryType.OPENING_BALANCE,
-- so production databases created from older migrations must be upgraded
-- without modifying or rebuilding the enum or any existing ledger rows.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'CustomerLedgerEntryType'
      AND e.enumlabel = 'OPENING_BALANCE'
  ) THEN
    ALTER TYPE "CustomerLedgerEntryType" ADD VALUE 'OPENING_BALANCE';
  END IF;
END $$;
