import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export type TenantBusinessDataPurgeMode = "RESET_KEEP_IDENTITY" | "PERMANENT_DELETE";

/**
 * One authoritative schema-aware business-data deletion manifest.
 *
 * Order is child -> parent. Identity/auth, subscriptions, billing history,
 * platform-admin audit history and the Tenant row are intentionally excluded.
 * Both trial cleanup/reset and permanent tenant deletion must use this manifest.
 */
const BUSINESS_TABLE_DELETE_ORDER = [
  "CustomerPaymentAllocation",
  "AdvanceSettlement",
  "InvoiceSnapshotItem",
  "InvoiceSnapshot",
  "SalesLedger",
  "SaleMaterialItem",
  "SaleItem",
  "Sale",
  "CustomerPayment",
  "CustomerLedger",
  "CustomerAccountSummary",
  "CustomerSaleIdempotency",
  "CustomerProfileIdempotency",
  "ProductionCostSnapshot",
  "LabourEntry",
  "ProductionMaterialConsumption",
  "ProductionLedger",
  "DamagedBrick",
  "FinishedGoodsAdjustment",
  "FinishedGoodsStock",
  "Production",
  "ProductionRecipeIdempotency",
  "ProductionRecipeMaterial",
  "ProductionRecipe",
  "InventoryValueLedger",
  "MaterialStockLedger",
  "MaterialAdjustment",
  "MaterialInventoryValuation",
  "MaterialStock",
  "MaterialPurchase",
  "VendorLedger",
  "VendorPayment",
  "VendorAccountSummary",
  "Vendor",
  "ExpenseLedger",
  "ExpenseDailySummary",
  "LabourLedger",
  "LabourPayment",
  "LabourWorkEntry",
  "LabourAccountSummary",
  "Labour",
  "Expense",
  "CashHandover",
  "CashierLedger",
  "Cashier",
  "LabourCategory",
  "ExpenseCategory",
  "Alert",
  "DashboardCache",
  "ReportExport",
  "InvoiceCounter",
  "MaterialCommerceConfig",
  "MaterialType",
  "BrickSize",
  "Unit",
  "Customer",
  "AuditLog",
  "UserPlant",
  "Plant"
] as const;

export type TenantBusinessDataTable = (typeof BUSINESS_TABLE_DELETE_ORDER)[number];
export type TenantBusinessDataManifest = Record<string, number> & { total: number };

type DbClient = Prisma.TransactionClient | typeof prisma;

function quotedTable(table: TenantBusinessDataTable): string {
  // table is sourced only from the static manifest above; never from user input.
  return `public."${table}"`;
}

export class TenantBusinessDataPurgeService {
  readonly tableDeleteOrder = BUSINESS_TABLE_DELETE_ORDER;

  async preview(tenantId: string): Promise<TenantBusinessDataManifest> {
    const manifest: Record<string, number> = {};
    let total = 0;
    for (const table of BUSINESS_TABLE_DELETE_ORDER) {
      const rows = await prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
        `SELECT COUNT(*)::bigint AS count FROM ${quotedTable(table)} WHERE "tenantId" = $1::uuid`,
        tenantId
      );
      const count = Number(rows[0]?.count ?? 0n);
      manifest[table] = count;
      total += count;
    }
    return { ...manifest, total };
  }

  async purgeTenantBusinessDataTx(
    tx: Prisma.TransactionClient,
    tenantId: string,
    mode: TenantBusinessDataPurgeMode
  ): Promise<TenantBusinessDataManifest> {
    const manifest: Record<string, number> = {};
    let total = 0;

    for (const table of BUSINESS_TABLE_DELETE_ORDER) {
      const deleted = await tx.$executeRawUnsafe(
        `DELETE FROM ${quotedTable(table)} WHERE "tenantId" = $1::uuid`,
        tenantId
      );
      manifest[table] = deleted;
      total += deleted;
    }

    if (mode === "PERMANENT_DELETE") {
      const deletedOnboarding = await tx.onboardingStatus.deleteMany({ where: { tenantId } });
      manifest.OnboardingStatus = deletedOnboarding.count;
      total += deletedOnboarding.count;
    } else {
      await tx.onboardingStatus.upsert({
        where: { tenantId },
        create: {
          tenantId,
          plantSetupCompleted: false,
          masterSetupCompleted: false,
          completed: false,
          nextStep: "PLANT_SETUP"
        },
        update: {
          plantSetupCompleted: false,
          masterSetupCompleted: false,
          completed: false,
          nextStep: "PLANT_SETUP"
        }
      });
      manifest.OnboardingStatus = 0;
    }

    return { ...manifest, total };
  }

  async purgeTenantBusinessData(tenantId: string, mode: TenantBusinessDataPurgeMode) {
    return prisma.$transaction((tx) => this.purgeTenantBusinessDataTx(tx, tenantId, mode));
  }
}
