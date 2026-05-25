DO $$
BEGIN
  CREATE TYPE "ExpensePaymentMethod" AS ENUM ('CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "ExpenseStatus" AS ENUM ('ACTIVE', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "ExpenseLedgerType" AS ENUM ('EXPENSE_CREATED', 'EXPENSE_UPDATED', 'EXPENSE_CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "Expense" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "categoryId" UUID NOT NULL,
  "amount" DECIMAL(14,2) NOT NULL,
  "expenseDate" TIMESTAMP(3) NOT NULL,
  "paymentMethod" "ExpensePaymentMethod",
  "paymentTimestamp" TIMESTAMP(3),
  "paymentNotes" TEXT,
  "notes" TEXT,
  "status" "ExpenseStatus" NOT NULL DEFAULT 'ACTIVE',
  "idempotencyKey" TEXT,
  "createdBy" UUID NOT NULL,
  "paidByUserId" UUID,
  "cancelledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ExpenseLedger" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "expenseId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "categoryId" UUID NOT NULL,
  "ledgerType" "ExpenseLedgerType" NOT NULL,
  "amount" DECIMAL(14,2) NOT NULL,
  "expenseDate" TIMESTAMP(3) NOT NULL,
  "paymentMethod" "ExpensePaymentMethod",
  "paymentTimestamp" TIMESTAMP(3),
  "paymentNotes" TEXT,
  "notes" TEXT,
  "expenseStatus" "ExpenseStatus" NOT NULL,
  "mutationIdempotencyKey" TEXT,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ExpenseLedger_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ExpenseDailySummary" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "categoryId" UUID NOT NULL,
  "summaryDate" TIMESTAMP(3) NOT NULL,
  "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "expenseCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ExpenseDailySummary_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Expense_tenantId_idempotencyKey_key" ON "Expense"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "Expense_tenantId_plantId_expenseDate_status_idx" ON "Expense"("tenantId", "plantId", "expenseDate", "status");
CREATE INDEX IF NOT EXISTS "Expense_tenantId_categoryId_expenseDate_status_idx" ON "Expense"("tenantId", "categoryId", "expenseDate", "status");
CREATE INDEX IF NOT EXISTS "Expense_tenantId_createdAt_idx" ON "Expense"("tenantId", "createdAt");

CREATE INDEX IF NOT EXISTS "ExpenseLedger_tenantId_expenseId_createdAt_idx" ON "ExpenseLedger"("tenantId", "expenseId", "createdAt");
CREATE INDEX IF NOT EXISTS "ExpenseLedger_tenantId_plantId_categoryId_createdAt_idx" ON "ExpenseLedger"("tenantId", "plantId", "categoryId", "createdAt");
CREATE INDEX IF NOT EXISTS "ExpenseLedger_tenantId_ledgerType_createdAt_idx" ON "ExpenseLedger"("tenantId", "ledgerType", "createdAt");
CREATE INDEX IF NOT EXISTS "ExpenseLedger_tenantId_mutationIdempotencyKey_idx" ON "ExpenseLedger"("tenantId", "mutationIdempotencyKey");

CREATE UNIQUE INDEX IF NOT EXISTS "ExpenseDailySummary_tenantId_plantId_categoryId_summaryDate_key" ON "ExpenseDailySummary"("tenantId", "plantId", "categoryId", "summaryDate");
CREATE INDEX IF NOT EXISTS "ExpenseDailySummary_tenantId_summaryDate_idx" ON "ExpenseDailySummary"("tenantId", "summaryDate");
CREATE INDEX IF NOT EXISTS "ExpenseDailySummary_tenantId_plantId_summaryDate_idx" ON "ExpenseDailySummary"("tenantId", "plantId", "summaryDate");
CREATE INDEX IF NOT EXISTS "ExpenseDailySummary_tenantId_categoryId_summaryDate_idx" ON "ExpenseDailySummary"("tenantId", "categoryId", "summaryDate");

ALTER TABLE "Expense"
  ADD CONSTRAINT "Expense_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "Expense_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "Expense_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "Expense_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "Expense_paidByUserId_fkey" FOREIGN KEY ("paidByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ExpenseLedger"
  ADD CONSTRAINT "ExpenseLedger_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ExpenseLedger_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ExpenseLedger_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ExpenseLedger_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ExpenseLedger_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExpenseDailySummary"
  ADD CONSTRAINT "ExpenseDailySummary_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ExpenseDailySummary_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ExpenseDailySummary_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
