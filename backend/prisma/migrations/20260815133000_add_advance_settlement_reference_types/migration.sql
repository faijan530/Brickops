-- Vendor opening balances and advance settlements are stored as ledger rows.
-- Some environments received the feature tables/entry types without these
-- shared reference enum values.
ALTER TYPE "InventoryReferenceType" ADD VALUE IF NOT EXISTS 'OPENING_BALANCE';
ALTER TYPE "InventoryReferenceType" ADD VALUE IF NOT EXISTS 'ADVANCE_SETTLEMENT';
ALTER TYPE "CustomerReferenceType" ADD VALUE IF NOT EXISTS 'ADVANCE_SETTLEMENT';
