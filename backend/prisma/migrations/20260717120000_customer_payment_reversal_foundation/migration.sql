CREATE TYPE "CustomerPaymentStatus" AS ENUM ('ACTIVE', 'REVERSED');

ALTER TABLE "CustomerPayment"
ADD COLUMN "status" "CustomerPaymentStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "reversedByUserId" UUID,
ADD COLUMN "reversedAt" TIMESTAMP(3),
ADD COLUMN "reversalReason" TEXT;

CREATE TABLE "CustomerPaymentAllocation" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "paymentId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerPaymentAllocation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CustomerPaymentAllocation_paymentId_saleId_key" ON "CustomerPaymentAllocation"("paymentId", "saleId");
CREATE INDEX "CustomerPaymentAllocation_tenantId_paymentId_idx" ON "CustomerPaymentAllocation"("tenantId", "paymentId");
CREATE INDEX "CustomerPaymentAllocation_tenantId_saleId_idx" ON "CustomerPaymentAllocation"("tenantId", "saleId");
CREATE INDEX "CustomerPayment_tenantId_customerId_status_paymentDate_idx" ON "CustomerPayment"("tenantId", "customerId", "status", "paymentDate");

ALTER TABLE "CustomerPayment"
ADD CONSTRAINT "CustomerPayment_reversedByUserId_fkey" FOREIGN KEY ("reversedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CustomerPaymentAllocation"
ADD CONSTRAINT "CustomerPaymentAllocation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CustomerPaymentAllocation"
ADD CONSTRAINT "CustomerPaymentAllocation_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "CustomerPayment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CustomerPaymentAllocation"
ADD CONSTRAINT "CustomerPaymentAllocation_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
