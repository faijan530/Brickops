/*
  Warnings:

  - Made the column `createdBy` on table `VendorLedger` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "ProductionCostSnapshot" DROP CONSTRAINT "ProductionCostSnapshot_productionId_fkey";

-- DropForeignKey
ALTER TABLE "UserPlant" DROP CONSTRAINT "UserPlant_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "VendorLedger" DROP CONSTRAINT "VendorLedger_createdBy_fkey";

-- DropIndex
DROP INDEX "ProductionMaterialConsumption_overrideActorId_idx";

-- AlterTable
ALTER TABLE "Expense" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ExpenseDailySummary" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "MaterialAdjustment" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "MaterialPurchase" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "MaterialStock" ADD COLUMN     "unitRate" DECIMAL(12,4),
ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "MaterialStockLedger" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Sale" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "UserPlant" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "VendorLedger" ALTER COLUMN "createdBy" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "ProductionCostSnapshot" ADD CONSTRAINT "ProductionCostSnapshot_productionId_fkey" FOREIGN KEY ("productionId") REFERENCES "Production"("id") ON DELETE CASCADE ON UPDATE CASCADE;
