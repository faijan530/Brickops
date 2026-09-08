import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import {
  DASHBOARD_TIMEZONE,
  DashboardPeriod,
  resolveDashboardRange
} from "../utils/dashboard-period";

type ProfitabilityInput = {
  tenantId: string;
  userId: string;
  roleName: string;
  plantId?: string;
  period?: DashboardPeriod;
  dateFrom?: string;
  dateTo?: string;
};

type SalesRow = {
  plantId: string;
  netSalesRevenue: Prisma.Decimal | null;
  billedAmount: Prisma.Decimal | null;
  gstCollected: Prisma.Decimal | null;
  dueAmount: Prisma.Decimal | null;
  salesCount: bigint | number;
};

type CollectionRow = { plantId: string; amount: Prisma.Decimal | null; count: bigint | number };
type PurchaseRow = { plantId: string; amount: Prisma.Decimal | null; count: bigint | number };
type ExpenseRow = { plantId: string; amount: Prisma.Decimal | null; count: bigint | number };
type LabourRow = { plantId: string; amount: Prisma.Decimal | null; count: bigint | number };
type ProductionCostRow = {
  plantId: string;
  quantity: Prisma.Decimal | null;
  cost: Prisma.Decimal | null;
  count: bigint | number;
};
type BrickCogsRow = {
  plantId: string;
  soldQuantity: Prisma.Decimal | null;
  costedQuantity: Prisma.Decimal | null;
  estimatedCogs: Prisma.Decimal | null;
};
type BrickCostTrustRow = {
  plantId: string;
  untrustedSnapshotCount: bigint | number;
};
type MaterialResaleCogsRow = {
  plantId: string;
  cogs: Prisma.Decimal | null;
  itemCount: bigint | number;
  untrustedCount: bigint | number;
};

const n = (value: Prisma.Decimal | bigint | number | string | null | undefined) => Number(value ?? 0);
const money = (value: number) => Number(value.toFixed(2));
const pct = (value: number) => Number(value.toFixed(2));

export class DashboardProfitabilityService {
  private async resolvePlantScope(input: ProfitabilityInput) {
    if (!(["Owner", "Manager", "Accountant"] as string[]).includes(input.roleName)) {
      throw new AppError("Profitability is not available for this role", 403, "PROFITABILITY_FORBIDDEN");
    }

    if (input.roleName === "Owner") {
      const plants = await prisma.plant.findMany({
        where: { tenantId: input.tenantId, status: "ACTIVE", deletedAt: null },
        select: {
          id: true,
          name: true,
          responsibleUser: {
            select: { id: true, fullName: true, role: { select: { name: true } } }
          }
        },
        orderBy: { name: "asc" }
      });
      if (input.plantId && !plants.some((row) => row.id === input.plantId)) {
        throw new AppError("You are not authorized to access profitability for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
      }
      return input.plantId ? plants.filter((row) => row.id === input.plantId) : plants;
    }

    const plants = await prisma.plant.findMany({
      where: {
        tenantId: input.tenantId,
        status: "ACTIVE",
        deletedAt: null,
        memberships: { some: { tenantId: input.tenantId, userId: input.userId, isActive: true } }
      },
      select: {
        id: true,
        name: true,
        responsibleUser: {
          select: { id: true, fullName: true, role: { select: { name: true } } }
        }
      },
      orderBy: { name: "asc" }
    });
    if (plants.length === 0) {
      throw new AppError("No active plant access is assigned to this user", 403, "PLANT_ACCESS_REQUIRED");
    }
    if (input.plantId && !plants.some((row) => row.id === input.plantId)) {
      throw new AppError("You are not authorized to access profitability for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
    return input.plantId ? plants.filter((row) => row.id === input.plantId) : plants;
  }

  async get(input: ProfitabilityInput) {
    const range = resolveDashboardRange(input);
    const plants = await this.resolvePlantScope(input);
    const plantIds = plants.map((row) => row.id);

    if (plantIds.length === 0) {
      return this.emptyResponse(input, range);
    }

    const plantIdsSql = Prisma.join(plantIds.map((id) => Prisma.sql`${id}::uuid`));

    const [
      salesRows,
      collectionRows,
      purchaseRows,
      expenseRows,
      labourRows,
      productionRows,
      brickCogsRows,
      brickCostTrustRows,
      materialResaleRows
    ] = await Promise.all([
      prisma.$queryRaw<SalesRow[]>(Prisma.sql`
        SELECT
          s."plantId",
          COALESCE(SUM(s."taxableAmount"), 0) AS "netSalesRevenue",
          COALESCE(SUM(s."totalAmount"), 0) AS "billedAmount",
          COALESCE(SUM(s."gstAmount"), 0) AS "gstCollected",
          COALESCE(SUM(s."dueAmount"), 0) AS "dueAmount",
          COUNT(*)::bigint AS "salesCount"
        FROM "Sale" s
        WHERE s."tenantId" = ${input.tenantId}::uuid
          AND s."plantId" IN (${plantIdsSql})
          AND s."salesStatus"::text = 'COMPLETED'
          AND s."salesDate" >= ${range.from}
          AND s."salesDate" < ${range.toExclusive}
        GROUP BY s."plantId"
      `),
      prisma.$queryRaw<CollectionRow[]>(Prisma.sql`
        SELECT
          s."plantId",
          COALESCE(SUM(a."amount"), 0) AS "amount",
          COUNT(*)::bigint AS "count"
        FROM "CustomerPaymentAllocation" a
        JOIN "CustomerPayment" cp ON cp."id" = a."paymentId" AND cp."tenantId" = a."tenantId"
        JOIN "Sale" s ON s."id" = a."saleId" AND s."tenantId" = a."tenantId"
        WHERE a."tenantId" = ${input.tenantId}::uuid
          AND s."plantId" IN (${plantIdsSql})
          AND s."salesStatus"::text = 'COMPLETED'
          AND cp."status"::text = 'ACTIVE'
          AND cp."paymentDate" >= ${range.from}
          AND cp."paymentDate" < ${range.toExclusive}
        GROUP BY s."plantId"
      `),
      prisma.$queryRaw<PurchaseRow[]>(Prisma.sql`
        SELECT
          p."plantId",
          COALESCE(SUM(p."totalAmount"), 0) AS "amount",
          COUNT(*)::bigint AS "count"
        FROM "MaterialPurchase" p
        WHERE p."tenantId" = ${input.tenantId}::uuid
          AND p."plantId" IN (${plantIdsSql})
          AND p."purchaseDate" >= ${range.from}
          AND p."purchaseDate" < ${range.toExclusive}
        GROUP BY p."plantId"
      `),
      prisma.$queryRaw<ExpenseRow[]>(Prisma.sql`
        SELECT
          e."plantId",
          COALESCE(SUM(e."amount"), 0) AS "amount",
          COUNT(*)::bigint AS "count"
        FROM "Expense" e
        WHERE e."tenantId" = ${input.tenantId}::uuid
          AND e."plantId" IN (${plantIdsSql})
          AND e."status"::text = 'ACTIVE'
          AND e."expenseDate" >= ${range.from}
          AND e."expenseDate" < ${range.toExclusive}
        GROUP BY e."plantId"
      `),
      prisma.$queryRaw<LabourRow[]>(Prisma.sql`
        SELECT
          w."plantId",
          COALESCE(SUM(w."finalAmount"), 0) AS "amount",
          COUNT(*)::bigint AS "count"
        FROM "LabourWorkEntry" w
        WHERE w."tenantId" = ${input.tenantId}::uuid
          AND w."plantId" IN (${plantIdsSql})
          AND w."status"::text = 'ACTIVE'
          AND w."workDate" >= ${range.from}
          AND w."workDate" < ${range.toExclusive}
        GROUP BY w."plantId"
      `),
      prisma.$queryRaw<ProductionCostRow[]>(Prisma.sql`
        SELECT
          p."plantId",
          COALESCE(SUM(p."quantityProduced"), 0) AS "quantity",
          COALESCE(SUM(c."totalMaterialCost"), 0) AS "cost",
          COUNT(*)::bigint AS "count"
        FROM "Production" p
        LEFT JOIN "ProductionCostSnapshot" c ON c."productionId" = p."id" AND c."tenantId" = p."tenantId"
        WHERE p."tenantId" = ${input.tenantId}::uuid
          AND p."plantId" IN (${plantIdsSql})
          AND p."productionDate" >= ${range.from}
          AND p."productionDate" < ${range.toExclusive}
        GROUP BY p."plantId"
      `),
      prisma.$queryRaw<BrickCogsRow[]>(Prisma.sql`
        WITH production_cost AS (
          SELECT
            p."plantId",
            p."brickSizeId",
            COALESCE(SUM(p."quantityProduced"), 0) AS "allProducedQty",
            COALESCE(SUM(CASE WHEN c."id" IS NOT NULL THEN p."quantityProduced" ELSE 0 END), 0) AS "snapshottedQty",
            COALESCE(SUM(c."totalMaterialCost"), 0) AS "snapshottedCost"
          FROM "Production" p
          LEFT JOIN "ProductionCostSnapshot" c ON c."productionId" = p."id" AND c."tenantId" = p."tenantId"
          WHERE p."tenantId" = ${input.tenantId}::uuid
            AND p."plantId" IN (${plantIdsSql})
            AND p."productionDate" < ${range.toExclusive}
          GROUP BY p."plantId", p."brickSizeId"
        ),
        sold AS (
          SELECT
            s."plantId",
            i."brickSizeId",
            COALESCE(SUM(i."quantity"), 0) AS "soldQty"
          FROM "Sale" s
          JOIN "SaleItem" i ON i."saleId" = s."id" AND i."tenantId" = s."tenantId"
          WHERE s."tenantId" = ${input.tenantId}::uuid
            AND s."plantId" IN (${plantIdsSql})
            AND s."salesStatus"::text = 'COMPLETED'
            AND s."salesDate" >= ${range.from}
            AND s."salesDate" < ${range.toExclusive}
          GROUP BY s."plantId", i."brickSizeId"
        )
        SELECT
          sold."plantId",
          COALESCE(SUM(sold."soldQty"), 0) AS "soldQuantity",
          COALESCE(SUM(
            CASE
              WHEN pc."allProducedQty" > 0 AND pc."snapshottedQty" > 0
                THEN sold."soldQty" * LEAST(1, pc."snapshottedQty" / pc."allProducedQty")
              ELSE 0
            END
          ), 0) AS "costedQuantity",
          COALESCE(SUM(
            CASE
              WHEN pc."snapshottedQty" > 0
                THEN sold."soldQty" * (pc."snapshottedCost" / pc."snapshottedQty")
              ELSE 0
            END
          ), 0) AS "estimatedCogs"
        FROM sold
        LEFT JOIN production_cost pc
          ON pc."plantId" = sold."plantId" AND pc."brickSizeId" = sold."brickSizeId"
        GROUP BY sold."plantId"
      `),
      prisma.$queryRaw<BrickCostTrustRow[]>(Prisma.sql`
        SELECT
          p."plantId",
          COUNT(DISTINCT c."id") FILTER (
            WHERE EXISTS (
              SELECT 1
              FROM jsonb_array_elements(COALESCE(c."materialBreakdown", '[]'::jsonb)) AS item
              WHERE COALESCE((item->>'costTrusted')::boolean, false) = false
            )
          )::bigint AS "untrustedSnapshotCount"
        FROM "Production" p
        JOIN "ProductionCostSnapshot" c ON c."productionId" = p."id" AND c."tenantId" = p."tenantId"
        WHERE p."tenantId" = ${input.tenantId}::uuid
          AND p."plantId" IN (${plantIdsSql})
          AND p."productionDate" < ${range.toExclusive}
          AND EXISTS (
            SELECT 1
            FROM "Sale" s
            JOIN "SaleItem" i ON i."saleId" = s."id" AND i."tenantId" = s."tenantId"
            WHERE s."tenantId" = p."tenantId"
              AND s."plantId" = p."plantId"
              AND i."brickSizeId" = p."brickSizeId"
              AND s."salesStatus"::text = 'COMPLETED'
              AND s."salesDate" >= ${range.from}
              AND s."salesDate" < ${range.toExclusive}
          )
        GROUP BY p."plantId"
      `),
      prisma.$queryRaw<MaterialResaleCogsRow[]>(Prisma.sql`
        SELECT
          s."plantId",
          COALESCE(SUM(COALESCE(m."costAmountSnapshot", 0)), 0) AS "cogs",
          COUNT(*)::bigint AS "itemCount",
          COALESCE(SUM(CASE WHEN COALESCE(m."costTrustedSnapshot", false) THEN 0 ELSE 1 END), 0)::bigint AS "untrustedCount"
        FROM "Sale" s
        JOIN "SaleMaterialItem" m ON m."saleId" = s."id" AND m."tenantId" = s."tenantId"
        WHERE s."tenantId" = ${input.tenantId}::uuid
          AND s."plantId" IN (${plantIdsSql})
          AND s."salesStatus"::text = 'COMPLETED'
          AND s."salesDate" >= ${range.from}
          AND s."salesDate" < ${range.toExclusive}
        GROUP BY s."plantId"
      `)
    ]);

    const sales = new Map(salesRows.map((row) => [row.plantId, row]));
    const collections = new Map(collectionRows.map((row) => [row.plantId, row]));
    const purchases = new Map(purchaseRows.map((row) => [row.plantId, row]));
    const expenses = new Map(expenseRows.map((row) => [row.plantId, row]));
    const labour = new Map(labourRows.map((row) => [row.plantId, row]));
    const production = new Map(productionRows.map((row) => [row.plantId, row]));
    const brickCogs = new Map(brickCogsRows.map((row) => [row.plantId, row]));
    const brickCostTrust = new Map(brickCostTrustRows.map((row) => [row.plantId, row]));
    const materialResale = new Map(materialResaleRows.map((row) => [row.plantId, row]));

    const rows = plants.map((plant) => {
      const sale = sales.get(plant.id);
      const collection = collections.get(plant.id);
      const purchase = purchases.get(plant.id);
      const expense = expenses.get(plant.id);
      const labourWork = labour.get(plant.id);
      const productionCost = production.get(plant.id);
      const brickCost = brickCogs.get(plant.id);
      const brickTrust = brickCostTrust.get(plant.id);
      const resaleCost = materialResale.get(plant.id);

      return this.buildMetrics({
        plant: {
          id: plant.id,
          name: plant.name,
          responsibleUser: plant.responsibleUser
            ? { id: plant.responsibleUser.id, name: plant.responsibleUser.fullName, roleName: plant.responsibleUser.role.name }
            : null
        },
        netSalesRevenue: n(sale?.netSalesRevenue),
        billedAmount: n(sale?.billedAmount),
        gstCollected: n(sale?.gstCollected),
        salesDue: n(sale?.dueAmount),
        salesCount: n(sale?.salesCount),
        collections: n(collection?.amount),
        collectionCount: n(collection?.count),
        purchaseSpend: n(purchase?.amount),
        purchaseCount: n(purchase?.count),
        operatingExpenses: n(expense?.amount),
        expenseCount: n(expense?.count),
        labourCost: n(labourWork?.amount),
        labourEntryCount: n(labourWork?.count),
        productionQuantity: n(productionCost?.quantity),
        productionCount: n(productionCost?.count),
        productionMaterialCostIncurred: n(productionCost?.cost),
        brickSoldQuantity: n(brickCost?.soldQuantity),
        brickCostedQuantity: n(brickCost?.costedQuantity),
        estimatedBrickMaterialCogs: n(brickCost?.estimatedCogs),
        brickCostUntrustedSnapshotCount: n(brickTrust?.untrustedSnapshotCount),
        materialResaleCogs: n(resaleCost?.cogs),
        materialResaleItemCount: n(resaleCost?.itemCount),
        materialResaleUntrustedCount: n(resaleCost?.untrustedCount)
      });
    });

    const summary = this.buildSummary(rows);

    return {
      metadata: {
        period: range.period,
        dateFrom: range.dateFrom,
        dateTo: range.dateTo,
        timezone: DASHBOARD_TIMEZONE,
        generatedAt: new Date().toISOString(),
        scope: {
          type: input.plantId ? "PLANT" : "ALL_ALLOWED",
          plantId: input.plantId ?? null,
          plantIds
        },
        methodology: "ESTIMATED_OPERATING_PROFITABILITY_V1",
        accountingNote:
          "Management estimate only. GST is excluded from revenue, purchases are shown separately, finished-brick material COGS is estimated from recorded production cost snapshots, and confidence reflects recorded valuation trust. Material resale uses sale-time cost snapshots."
      },
      summary,
      plants: rows
    };
  }

  private buildMetrics(input: {
    plant: { id: string; name: string; responsibleUser: { id: string; name: string; roleName: string } | null };
    netSalesRevenue: number;
    billedAmount: number;
    gstCollected: number;
    salesDue: number;
    salesCount: number;
    collections: number;
    collectionCount: number;
    purchaseSpend: number;
    purchaseCount: number;
    operatingExpenses: number;
    expenseCount: number;
    labourCost: number;
    labourEntryCount: number;
    productionQuantity: number;
    productionCount: number;
    productionMaterialCostIncurred: number;
    brickSoldQuantity: number;
    brickCostedQuantity: number;
    estimatedBrickMaterialCogs: number;
    brickCostUntrustedSnapshotCount: number;
    materialResaleCogs: number;
    materialResaleItemCount: number;
    materialResaleUntrustedCount: number;
  }) {
    const brickCostCoveragePct = input.brickSoldQuantity > 0
      ? Math.max(0, Math.min(100, (input.brickCostedQuantity / input.brickSoldQuantity) * 100))
      : 100;
    const estimatedOperatingProfit =
      input.netSalesRevenue -
      input.estimatedBrickMaterialCogs -
      input.materialResaleCogs -
      input.labourCost -
      input.operatingExpenses;
    const operatingMarginPct = input.netSalesRevenue > 0 ? (estimatedOperatingProfit / input.netSalesRevenue) * 100 : null;
    const confidence = this.confidence(
      brickCostCoveragePct,
      input.materialResaleUntrustedCount,
      input.brickCostUntrustedSnapshotCount
    );
    const warnings: string[] = ["NOT_STATUTORY_PNL"];
    if (brickCostCoveragePct < 99.995 && input.brickSoldQuantity > 0) warnings.push("BRICK_COST_COVERAGE_PARTIAL");
    if (input.brickCostUntrustedSnapshotCount > 0) warnings.push("BRICK_COST_SNAPSHOT_UNTRUSTED");
    if (input.materialResaleUntrustedCount > 0) warnings.push("MATERIAL_RESALE_COST_UNTRUSTED");

    return {
      plant: input.plant,
      entryCounts: {
        production: input.productionCount,
        sales: input.salesCount,
        purchases: input.purchaseCount,
        expenses: input.expenseCount,
        labour: input.labourEntryCount,
        collections: input.collectionCount
      },
      netSalesRevenue: money(input.netSalesRevenue),
      billedAmount: money(input.billedAmount),
      gstCollected: money(input.gstCollected),
      collections: money(input.collections),
      salesDue: money(input.salesDue),
      purchaseSpend: money(input.purchaseSpend),
      productionQuantity: input.productionQuantity,
      productionMaterialCostIncurred: money(input.productionMaterialCostIncurred),
      estimatedBrickMaterialCogs: money(input.estimatedBrickMaterialCogs),
      materialResaleCogs: money(input.materialResaleCogs),
      labourCost: money(input.labourCost),
      operatingExpenses: money(input.operatingExpenses),
      estimatedOperatingProfit: money(estimatedOperatingProfit),
      operatingMarginPct: operatingMarginPct === null ? null : pct(operatingMarginPct),
      brickSoldQuantity: input.brickSoldQuantity,
      brickCostedQuantity: input.brickCostedQuantity,
      brickCostCoveragePct: pct(brickCostCoveragePct),
      brickCostUntrustedSnapshotCount: input.brickCostUntrustedSnapshotCount,
      materialResaleItemCount: input.materialResaleItemCount,
      materialResaleUntrustedCount: input.materialResaleUntrustedCount,
      confidence,
      warnings
    };
  }

  private buildSummary(rows: Array<ReturnType<DashboardProfitabilityService["buildMetrics"]>>) {
    const sum = (field: keyof ReturnType<DashboardProfitabilityService["buildMetrics"]>) =>
      rows.reduce((acc, row) => acc + (typeof row[field] === "number" ? (row[field] as number) : 0), 0);

    const netSalesRevenue = sum("netSalesRevenue");
    const estimatedOperatingProfit = sum("estimatedOperatingProfit");
    const brickSoldQuantity = sum("brickSoldQuantity");
    const brickCostedQuantity = sum("brickCostedQuantity");
    const brickCostCoveragePct = brickSoldQuantity > 0 ? (brickCostedQuantity / brickSoldQuantity) * 100 : 100;
    const brickCostUntrustedSnapshotCount = sum("brickCostUntrustedSnapshotCount");
    const materialResaleUntrustedCount = sum("materialResaleUntrustedCount");
    const confidence = this.confidence(
      brickCostCoveragePct,
      materialResaleUntrustedCount,
      brickCostUntrustedSnapshotCount
    );
    const warnings = new Set<string>(["NOT_STATUTORY_PNL"]);
    rows.flatMap((row) => row.warnings).forEach((warning) => warnings.add(warning));

    return {
      netSalesRevenue: money(netSalesRevenue),
      billedAmount: money(sum("billedAmount")),
      gstCollected: money(sum("gstCollected")),
      collections: money(sum("collections")),
      salesDue: money(sum("salesDue")),
      purchaseSpend: money(sum("purchaseSpend")),
      productionQuantity: sum("productionQuantity"),
      productionMaterialCostIncurred: money(sum("productionMaterialCostIncurred")),
      estimatedBrickMaterialCogs: money(sum("estimatedBrickMaterialCogs")),
      materialResaleCogs: money(sum("materialResaleCogs")),
      labourCost: money(sum("labourCost")),
      operatingExpenses: money(sum("operatingExpenses")),
      estimatedOperatingProfit: money(estimatedOperatingProfit),
      operatingMarginPct: netSalesRevenue > 0 ? pct((estimatedOperatingProfit / netSalesRevenue) * 100) : null,
      brickSoldQuantity,
      brickCostedQuantity,
      brickCostCoveragePct: pct(Math.max(0, Math.min(100, brickCostCoveragePct))),
      brickCostUntrustedSnapshotCount,
      materialResaleUntrustedCount,
      confidence,
      warnings: [...warnings]
    };
  }

  private confidence(
    coveragePct: number,
    untrustedMaterialResaleCount: number,
    untrustedBrickSnapshotCount: number
  ): "HIGH" | "PARTIAL" | "LOW" {
    if (untrustedMaterialResaleCount === 0 && untrustedBrickSnapshotCount === 0 && coveragePct >= 99.995) return "HIGH";
    if (coveragePct >= 80) return "PARTIAL";
    return "LOW";
  }

  private emptyResponse(input: ProfitabilityInput, range: ReturnType<typeof resolveDashboardRange>) {
    const zero = {
      netSalesRevenue: 0,
      billedAmount: 0,
      gstCollected: 0,
      collections: 0,
      salesDue: 0,
      purchaseSpend: 0,
      productionQuantity: 0,
      productionMaterialCostIncurred: 0,
      estimatedBrickMaterialCogs: 0,
      materialResaleCogs: 0,
      labourCost: 0,
      operatingExpenses: 0,
      estimatedOperatingProfit: 0,
      operatingMarginPct: null,
      brickSoldQuantity: 0,
      brickCostedQuantity: 0,
      brickCostCoveragePct: 100,
      brickCostUntrustedSnapshotCount: 0,
      materialResaleUntrustedCount: 0,
      confidence: "HIGH" as const,
      warnings: ["NOT_STATUTORY_PNL"]
    };
    return {
      metadata: {
        period: range.period,
        dateFrom: range.dateFrom,
        dateTo: range.dateTo,
        timezone: DASHBOARD_TIMEZONE,
        generatedAt: new Date().toISOString(),
        scope: { type: input.plantId ? "PLANT" : "ALL_ALLOWED", plantId: input.plantId ?? null, plantIds: [] },
        methodology: "ESTIMATED_OPERATING_PROFITABILITY_V1",
        accountingNote:
          "Management estimate only. GST is excluded from revenue, purchases are shown separately, finished-brick material COGS is estimated from recorded production cost snapshots, and confidence reflects recorded valuation trust. Material resale uses sale-time cost snapshots."
      },
      summary: zero,
      plants: []
    };
  }
}
