-- AlterTable
ALTER TABLE "VendorPayment" ADD COLUMN     "cashierId" UUID,
ADD COLUMN     "plantId" UUID;

-- CreateIndex
CREATE INDEX "VendorPayment_tenantId_cashierId_idx" ON "VendorPayment"("tenantId", "cashierId");

-- CreateIndex
CREATE INDEX "VendorPayment_tenantId_plantId_idx" ON "VendorPayment"("tenantId", "plantId");

-- AddForeignKey
ALTER TABLE "VendorPayment" ADD CONSTRAINT "VendorPayment_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "Cashier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VendorPayment" ADD CONSTRAINT "VendorPayment_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
