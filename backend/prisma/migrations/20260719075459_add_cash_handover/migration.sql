-- CreateTable
CREATE TABLE "CashHandover" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "cashierId" UUID NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "receivedByUserId" UUID NOT NULL,
    "handoverDate" TIMESTAMP(3) NOT NULL,
    "remarks" TEXT,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CashHandover_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CashHandover_tenantId_idx" ON "CashHandover"("tenantId");

-- CreateIndex
CREATE INDEX "CashHandover_tenantId_cashierId_idx" ON "CashHandover"("tenantId", "cashierId");

-- CreateIndex
CREATE INDEX "CashHandover_tenantId_handoverDate_idx" ON "CashHandover"("tenantId", "handoverDate");

-- AddForeignKey
ALTER TABLE "CashHandover" ADD CONSTRAINT "CashHandover_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashHandover" ADD CONSTRAINT "CashHandover_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "Cashier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashHandover" ADD CONSTRAINT "CashHandover_receivedByUserId_fkey" FOREIGN KEY ("receivedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashHandover" ADD CONSTRAINT "CashHandover_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
