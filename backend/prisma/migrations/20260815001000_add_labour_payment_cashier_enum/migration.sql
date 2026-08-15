-- AlterEnum
-- Add labour payment cashier transaction types to keep production enum in sync with Prisma schema.

ALTER TYPE "CashierLedgerTransactionType" ADD VALUE 'LABOUR_PAYMENT';
ALTER TYPE "CashierLedgerTransactionType" ADD VALUE 'LABOUR_PAYMENT_REVERSAL';
