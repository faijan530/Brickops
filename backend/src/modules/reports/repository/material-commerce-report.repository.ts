import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import type { ReportScope } from "./reports-extension.repository";

type MaterialCommerceSummaryRow = {
  materialResaleRevenue: Prisma.Decimal;
  trustedMaterialCogs: Prisma.Decimal;
  materialSaleLineCount: bigint;
  trustedMaterialSaleLineCount: bigint;
  currentInventoryValue: Prisma.Decimal;
  trustedInventoryValue: Prisma.Decimal;
  inventoryValuationCount: bigint;
  trustedInventoryValuationCount: bigint;
};

export class MaterialCommerceReportRepository {
  private plantPredicate(scope: ReportScope, saleAlias: string, valuationAlias: string) {
    const ids = scope.plantId ? [scope.plantId] : scope.plantIds;
    if (ids === undefined) return { sale: Prisma.empty, valuation: Prisma.empty };
    if (ids.length === 0) {
      return {
        sale: Prisma.sql`AND FALSE`,
        valuation: Prisma.sql`AND FALSE`
      };
    }
    const saleColumn = Prisma.raw(`${saleAlias}."plantId"`);
    const valuationColumn = Prisma.raw(`${valuationAlias}."plantId"`);
    return {
      sale: Prisma.sql`AND ${saleColumn} IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})`,
      valuation: Prisma.sql`AND ${valuationColumn} IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})`
    };
  }

  async summary(scope: ReportScope) {
    const plant = this.plantPredicate(scope, "s", "v");
    const rows = await prisma.$queryRaw<MaterialCommerceSummaryRow[]>(Prisma.sql`
      SELECT
        COALESCE((
          SELECT SUM(i."amount")
          FROM "SaleMaterialItem" i
          JOIN "Sale" s ON s."id" = i."saleId" AND s."tenantId" = i."tenantId"
          WHERE i."tenantId" = ${scope.tenantId}::uuid
            AND s."salesStatus"::text = 'COMPLETED'
            ${plant.sale}
        ), 0) AS "materialResaleRevenue",
        COALESCE((
          SELECT SUM(i."costAmountSnapshot")
          FROM "SaleMaterialItem" i
          JOIN "Sale" s ON s."id" = i."saleId" AND s."tenantId" = i."tenantId"
          WHERE i."tenantId" = ${scope.tenantId}::uuid
            AND s."salesStatus"::text = 'COMPLETED'
            AND i."costTrustedSnapshot" = true
            ${plant.sale}
        ), 0) AS "trustedMaterialCogs",
        COALESCE((
          SELECT COUNT(*)::bigint
          FROM "SaleMaterialItem" i
          JOIN "Sale" s ON s."id" = i."saleId" AND s."tenantId" = i."tenantId"
          WHERE i."tenantId" = ${scope.tenantId}::uuid
            AND s."salesStatus"::text = 'COMPLETED'
            ${plant.sale}
        ), 0) AS "materialSaleLineCount",
        COALESCE((
          SELECT COUNT(*)::bigint
          FROM "SaleMaterialItem" i
          JOIN "Sale" s ON s."id" = i."saleId" AND s."tenantId" = i."tenantId"
          WHERE i."tenantId" = ${scope.tenantId}::uuid
            AND s."salesStatus"::text = 'COMPLETED'
            AND i."costTrustedSnapshot" = true
            ${plant.sale}
        ), 0) AS "trustedMaterialSaleLineCount",
        COALESCE((
          SELECT SUM(v."inventoryValue")
          FROM "MaterialInventoryValuation" v
          WHERE v."tenantId" = ${scope.tenantId}::uuid
            ${plant.valuation}
        ), 0) AS "currentInventoryValue",
        COALESCE((
          SELECT SUM(v."inventoryValue")
          FROM "MaterialInventoryValuation" v
          WHERE v."tenantId" = ${scope.tenantId}::uuid
            AND v."isTrusted" = true
            ${plant.valuation}
        ), 0) AS "trustedInventoryValue",
        COALESCE((
          SELECT COUNT(*)::bigint
          FROM "MaterialInventoryValuation" v
          WHERE v."tenantId" = ${scope.tenantId}::uuid
            ${plant.valuation}
        ), 0) AS "inventoryValuationCount",
        COALESCE((
          SELECT COUNT(*)::bigint
          FROM "MaterialInventoryValuation" v
          WHERE v."tenantId" = ${scope.tenantId}::uuid
            AND v."isTrusted" = true
            ${plant.valuation}
        ), 0) AS "trustedInventoryValuationCount"
    `);

    const row = rows[0];
    const revenue = Number(row?.materialResaleRevenue ?? 0);
    const cogs = Number(row?.trustedMaterialCogs ?? 0);
    const saleLineCount = Number(row?.materialSaleLineCount ?? 0n);
    const trustedSaleLineCount = Number(row?.trustedMaterialSaleLineCount ?? 0n);
    const valuationCount = Number(row?.inventoryValuationCount ?? 0n);
    const trustedValuationCount = Number(row?.trustedInventoryValuationCount ?? 0n);
    const allMaterialSaleCostTrusted = saleLineCount === trustedSaleLineCount;
    const allInventoryValuationTrusted = valuationCount === trustedValuationCount;

    return {
      materialResaleRevenue: revenue,
      trustedMaterialCogs: cogs,
      materialResaleGrossMargin: allMaterialSaleCostTrusted ? revenue - cogs : null,
      materialSaleLineCount: saleLineCount,
      trustedMaterialSaleLineCount: trustedSaleLineCount,
      materialResaleCostStatus: allMaterialSaleCostTrusted ? "TRUSTED" as const : "PARTIAL_UNTRUSTED" as const,
      currentRawMaterialInventoryValue: Number(row?.currentInventoryValue ?? 0),
      trustedRawMaterialInventoryValue: Number(row?.trustedInventoryValue ?? 0),
      inventoryValuationCount: valuationCount,
      trustedInventoryValuationCount: trustedValuationCount,
      rawMaterialInventoryValueStatus: allInventoryValuationTrusted ? "TRUSTED" as const : "PARTIAL_UNTRUSTED" as const
    };
  }
}
