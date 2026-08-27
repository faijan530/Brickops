import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

type ValuationRow = {
  plantId: string;
  materialId: string;
  averageUnitCost: Prisma.Decimal;
  inventoryValue: Prisma.Decimal;
  costMethod: string;
  isTrusted: boolean;
};

export class MaterialStockRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  async list(tenantId: string, plantId?: string, lowOnly?: boolean, plantIds?: string[]) {
    const stocks = await prisma.materialStock.findMany({
      where: {
        tenantId,
        ...(plantId ? { plantId } : {}),
        ...(plantIds && !plantId ? { plantId: { in: plantIds } } : {}),
        ...(lowOnly ? { currentQuantity: { lt: prisma.materialStock.fields.lowStockThreshold } } : {})
      },
      include: { material: { include: { unit: true } }, plant: true, unit: true },
      orderBy: [{ plantId: "asc" }, { material: { name: "asc" } }]
    });
    if (!stocks.length) return stocks;

    const scopedPlantIds = [...new Set(stocks.map((row) => row.plantId))];
    const scopedMaterialIds = [...new Set(stocks.map((row) => row.materialId))];
    const valuations = await prisma.$queryRaw<ValuationRow[]>(Prisma.sql`
      SELECT "plantId", "materialId", "averageUnitCost", "inventoryValue", "costMethod", "isTrusted"
      FROM "MaterialInventoryValuation"
      WHERE "tenantId" = ${tenantId}::uuid
        AND "plantId" IN (${Prisma.join(scopedPlantIds.map((id) => Prisma.sql`${id}::uuid`))})
        AND "materialId" IN (${Prisma.join(scopedMaterialIds.map((id) => Prisma.sql`${id}::uuid`))})
    `);
    const valuationMap = new Map(valuations.map((row) => [`${row.plantId}:${row.materialId}`, row]));

    return stocks.map((stock) => {
      const valuation = valuationMap.get(`${stock.plantId}:${stock.materialId}`);
      return {
        ...stock,
        averageUnitCost: valuation?.averageUnitCost ?? null,
        inventoryValue: valuation?.inventoryValue ?? null,
        costMethod: valuation?.costMethod ?? "LEGACY_UNKNOWN",
        costTrusted: valuation?.isTrusted ?? false,
        costStatus: valuation?.isTrusted ? "TRUSTED" as const : valuation ? "NEEDS_CONFIRMATION" as const : "UNKNOWN" as const
      };
    });
  }

  async summary(tenantId: string, plantId?: string, plantIds?: string[]) {
    const where = { tenantId, ...(plantId ? { plantId } : {}), ...(plantIds && !plantId ? { plantId: { in: plantIds } } : {}) };
    const [total, byPlant, byMaterial] = await Promise.all([
      prisma.materialStock.aggregate({
        where,
        _sum: { currentQuantity: true },
        _count: { _all: true }
      }),
      prisma.materialStock.groupBy({
        by: ["plantId"],
        where,
        _sum: { currentQuantity: true },
        _count: { _all: true }
      }),
      prisma.materialStock.groupBy({
        by: ["materialId"],
        where,
        _sum: { currentQuantity: true },
        _count: { _all: true }
      })
    ]);

    const [plants, materials] = await Promise.all([
      prisma.plant.findMany({
        where: { tenantId, id: { in: byPlant.map((row) => row.plantId) } },
        select: { id: true, name: true }
      }),
      prisma.materialType.findMany({
        where: { tenantId, id: { in: byMaterial.map((row) => row.materialId) } },
        select: { id: true, name: true }
      })
    ]);

    const lowStockRows = await prisma.materialStock.findMany({
      where: { tenantId, ...(plantId ? { plantId } : {}), ...(plantIds && !plantId ? { plantId: { in: plantIds } } : {}), currentQuantity: { lt: prisma.materialStock.fields.lowStockThreshold } },
      select: { materialId: true }
    });

    const plantMap = new Map(plants.map((p) => [p.id, p.name]));
    const materialMap = new Map(materials.map((m) => [m.id, m.name]));

    const valuationPlantFilter = plantId
      ? Prisma.sql`AND "plantId" = ${plantId}::uuid`
      : plantIds && plantIds.length > 0
        ? Prisma.sql`AND "plantId" IN (${Prisma.join(plantIds.map((id) => Prisma.sql`${id}::uuid`))})`
        : Prisma.empty;
    const valuation = await prisma.$queryRaw<Array<{ inventoryValue: Prisma.Decimal; trustedInventoryValue: Prisma.Decimal; rows: bigint; trustedRows: bigint }>>(Prisma.sql`
      SELECT
        COALESCE(SUM("inventoryValue"), 0) AS "inventoryValue",
        COALESCE(SUM(CASE WHEN "isTrusted" THEN "inventoryValue" ELSE 0 END), 0) AS "trustedInventoryValue",
        COUNT(*)::bigint AS "rows",
        COUNT(*) FILTER (WHERE "isTrusted")::bigint AS "trustedRows"
      FROM "MaterialInventoryValuation"
      WHERE "tenantId" = ${tenantId}::uuid ${valuationPlantFilter}
    `);
    const value = valuation[0];

    return {
      totalStockQuantity: String(total._sum.currentQuantity ?? 0),
      totalStockRows: total._count._all,
      lowStockMaterialCount: new Set(lowStockRows.map((row) => row.materialId)).size,
      inventoryValue: String(value?.inventoryValue ?? 0),
      trustedInventoryValue: String(value?.trustedInventoryValue ?? 0),
      valuationStatus: Number(value?.rows ?? 0n) === Number(value?.trustedRows ?? 0n) ? "TRUSTED" as const : "PARTIAL_UNTRUSTED" as const,
      byPlant: byPlant.map((row) => ({
        plantId: row.plantId,
        plantName: plantMap.get(row.plantId) ?? row.plantId,
        totalStockQuantity: String(row._sum.currentQuantity ?? 0),
        materialCount: row._count._all
      })),
      byMaterial: byMaterial.map((row) => ({
        materialId: row.materialId,
        materialName: materialMap.get(row.materialId) ?? row.materialId,
        totalStockQuantity: String(row._sum.currentQuantity ?? 0),
        plantCount: row._count._all
      }))
    };
  }

  async findById(tenantId: string, id: string) {
    const stock = await prisma.materialStock.findFirst({
      where: { tenantId, id },
      include: { material: true, plant: true, unit: true }
    });
    if (!stock) return null;
    const rows = await prisma.$queryRaw<ValuationRow[]>(Prisma.sql`
      SELECT "plantId", "materialId", "averageUnitCost", "inventoryValue", "costMethod", "isTrusted"
      FROM "MaterialInventoryValuation"
      WHERE "tenantId" = ${tenantId}::uuid AND "plantId" = ${stock.plantId}::uuid AND "materialId" = ${stock.materialId}::uuid
      LIMIT 1
    `);
    const valuation = rows[0];
    return {
      ...stock,
      averageUnitCost: valuation?.averageUnitCost ?? null,
      inventoryValue: valuation?.inventoryValue ?? null,
      costMethod: valuation?.costMethod ?? "LEGACY_UNKNOWN",
      costTrusted: valuation?.isTrusted ?? false,
      costStatus: valuation?.isTrusted ? "TRUSTED" as const : valuation ? "NEEDS_CONFIRMATION" as const : "UNKNOWN" as const
    };
  }

  updateThreshold(input: { tenantId: string; stockId: string; lowStockThreshold: number }) {
    return prisma.materialStock.update({
      where: { id: input.stockId },
      data: { lowStockThreshold: input.lowStockThreshold }
    });
  }
}
