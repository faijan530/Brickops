-- CreateEnum
CREATE TYPE "CashierLedgerTransactionType" AS ENUM ('OPENING_BALANCE', 'CUSTOMER_PAYMENT', 'CUSTOMER_PAYMENT_REVERSAL', 'EXPENSE', 'EXPENSE_REVERSAL', 'MANUAL_CREDIT', 'MANUAL_DEBIT');

-- CreateEnum
CREATE TYPE "CashierLedgerStatus" AS ENUM ('ACTIVE', 'REVERSED');

-- AlterTable
ALTER TABLE "CustomerPayment" ADD COLUMN     "cashierId" UUID;

-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "cashierId" UUID;

-- CreateTable
CREATE TABLE "Cashier" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "plantId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "openingBalance" DECIMAL(14,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cashier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashierLedger" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "plantId" UUID NOT NULL,
    "cashierId" UUID NOT NULL,
    "transactionType" "CashierLedgerTransactionType" NOT NULL,
    "referenceType" TEXT NOT NULL,
    "referenceId" UUID,
    "creditAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "debitAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "transactionDate" TIMESTAMP(3) NOT NULL,
    "status" "CashierLedgerStatus" NOT NULL DEFAULT 'ACTIVE',
    "remarks" TEXT,
    "createdBy" UUID NOT NULL,
    "reversalOfLedgerId" UUID,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CashierLedger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Cashier_tenantId_idx" ON "Cashier"("tenantId");

-- CreateIndex
CREATE INDEX "Cashier_tenantId_plantId_idx" ON "Cashier"("tenantId", "plantId");

-- CreateIndex
CREATE INDEX "Cashier_tenantId_userId_idx" ON "Cashier"("tenantId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Cashier_tenantId_plantId_userId_key" ON "Cashier"("tenantId", "plantId", "userId");

-- CreateIndex
CREATE INDEX "CashierLedger_tenantId_plantId_idx" ON "CashierLedger"("tenantId", "plantId");

-- CreateIndex
CREATE INDEX "CashierLedger_tenantId_cashierId_transactionDate_idx" ON "CashierLedger"("tenantId", "cashierId", "transactionDate");

-- CreateIndex
CREATE INDEX "CashierLedger_tenantId_referenceType_referenceId_idx" ON "CashierLedger"("tenantId", "referenceType", "referenceId");

-- CreateIndex
CREATE INDEX "CashierLedger_tenantId_cashierId_status_idx" ON "CashierLedger"("tenantId", "cashierId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CashierLedger_tenantId_idempotencyKey_key" ON "CashierLedger"("tenantId", "idempotencyKey");

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "Cashier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerPayment" ADD CONSTRAINT "CustomerPayment_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "Cashier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cashier" ADD CONSTRAINT "Cashier_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cashier" ADD CONSTRAINT "Cashier_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cashier" ADD CONSTRAINT "Cashier_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cashier" ADD CONSTRAINT "Cashier_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashierLedger" ADD CONSTRAINT "CashierLedger_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashierLedger" ADD CONSTRAINT "CashierLedger_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashierLedger" ADD CONSTRAINT "CashierLedger_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "Cashier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashierLedger" ADD CONSTRAINT "CashierLedger_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashierLedger" ADD CONSTRAINT "CashierLedger_reversalOfLedgerId_fkey" FOREIGN KEY ("reversalOfLedgerId") REFERENCES "CashierLedger"("id") ON DELETE SET NULL ON UPDATE CASCADE;
