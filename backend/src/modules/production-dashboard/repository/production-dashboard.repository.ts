import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

type DashboardRange = {
  from: Date;
  to: Date;
};

type SummaryFilters = {
  tenantId: string;
  plantId?: string;
  plantIds?: string[];
  range: DashboardRange;
};

function stockWhere(filters: SummaryFilters): Prisma.FinishedGoodsStockWhereInput {
  return {
    tenantId: filters.tenantId,
    ...(filters.plantId ? { plantId: filters.plantId } : {}),
    ...(filters.plantIds && !filters.plantId ? { plantId: { in: filters.plantIds } } : {})
  };
}

function productionWhere(filters: SummaryFilters): Prisma.ProductionWhereInput {
  return {
    tenantId: filters.tenantId,
    ...(filters.plantId ? { plantId: filters.plantId } : {}),
    ...(filters.plantIds && !filters.plantId ? { plantId: { in: filters.plantIds } } : {}),
    productionDate: {
      gte: filters.range.from,
      lte: filters.range.to
    },
    status: "POSTED"
  };
}

function labourWhere(filters: SummaryFilters): Prisma.LabourEntryWhereInput {
  return {
    tenantId: filters.tenantId,
    ...(filters.plantId ? { plantId: filters.plantId } : {}),
    ...(filters.plantIds && !filters.plantId ? { plantId: { in: filters.plantIds } } : {}),
    workDate: {
      gte: filters.range.from,
      lte: filters.range.to
    }
  };
}

export class ProductionDashboardRepository {
  async getSummary(filters: SummaryFilters) {
    const [
      todayProduction,
      productionTotals,
      productionPlantWise,
      finishedStockTotals,
      finishedStockPlantWise,
      labourTotals,
      labourPlantWise,
      reversedCount,
      overrideCount,
      directCostTotals
    ] = await Promise.all([
      prisma.production.aggregate({
        where: {
          tenantId: filters.tenantId,
          ...(filters.plantId ? { plantId: filters.plantId } : {}),
          ...(filters.plantIds && !filters.plantId ? { plantId: { in: filters.plantIds } } : {}),
          productionDate: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
            lte: new Date(new Date().setHours(23, 59, 59, 999))
          },
          status: "POSTED"
        },
        _sum: { quantityProduced: true }
      }),
      prisma.production.aggregate({
        where: productionWhere(filters),
        _sum: { quantityProduced: true }
      }),
      prisma.production.groupBy({
        by: ["plantId"],
        where: productionWhere(filters),
        _sum: { quantityProduced: true }
      }),
      prisma.finishedGoodsStock.aggregate({
        where: stockWhere(filters),
        _sum: { availableQuantity: true, damagedQuantity: true }
      }),
      prisma.finishedGoodsStock.groupBy({
        by: ["plantId"],
        where: stockWhere(filters),
        _sum: { availableQuantity: true, damagedQuantity: true }
      }),
      prisma.labourEntry.aggregate({
        where: labourWhere(filters),
        _sum: { wageAmount: true, workerCount: true },
        _count: { _all: true }
      }),
      prisma.labourEntry.groupBy({
        by: ["plantId"],
        where: labourWhere(filters),
        _sum: { wageAmount: true, workerCount: true },
        _count: { _all: true }
      }),
      prisma.production.count({
        where: {
          tenantId: filters.tenantId,
          ...(filters.plantId ? { plantId: filters.plantId } : {}),
          ...(filters.plantIds && !filters.plantId ? { plantId: { in: filters.plantIds } } : {}),
          productionDate: { gte: filters.range.from, lte: filters.range.to },
          status: "REVERSED"
        }
      }),
      prisma.production.count({
        where: {
          ...productionWhere(filters),
          materialConsumptions: { some: { isOverridden: true } }
        }
      }),
      prisma.productionCostSnapshot.aggregate({
        where: {
          tenantId: filters.tenantId,
          calculationVersion: { gte: 2 },
          production: productionWhere(filters)
        },
        _sum: {
          totalMaterialCost: true,
          labourCost: true,
          totalDirectCost: true
        },
        _count: { _all: true }
      })
    ]);

    const plantIds = Array.from(new Set([
      ...productionPlantWise.map((row) => row.plantId),
      ...finishedStockPlantWise.map((row) => row.plantId),
      ...labourPlantWise.map((row) => row.plantId)
    ]));

    const plants = plantIds.length
      ? await prisma.plant.findMany({ where: { id: { in: plantIds } }, select: { id: true, name: true } })
      : [];
    const plantNameById = new Map(plants.map((plant) => [plant.id, plant.name]));

    return {
      todayProduction: String(todayProduction._sum.quantityProduced ?? 0),
      rangeProduction: {
        totalQuantityProduced: String(productionTotals._sum.quantityProduced ?? 0),
        plantWise: productionPlantWise.map((row) => ({
          plantId: row.plantId,
          plantName: plantNameById.get(row.plantId) ?? "Unknown plant",
          quantityProduced: String(row._sum.quantityProduced ?? 0)
        }))
      },
      finishedStockSummary: {
        totalAvailable: String(finishedStockTotals._sum.availableQuantity ?? 0),
        totalDamaged: String(finishedStockTotals._sum.damagedQuantity ?? 0),
        plantWise: finishedStockPlantWise.map((row) => ({
          plantId: row.plantId,
          plantName: plantNameById.get(row.plantId) ?? "Unknown plant",
          availableQuantity: String(row._sum.availableQuantity ?? 0),
          damagedQuantity: String(row._sum.damagedQuantity ?? 0)
        }))
      },
      damagedStockSummary: {
        totalDamaged: String(finishedStockTotals._sum.damagedQuantity ?? 0),
        plantWise: finishedStockPlantWise.map((row) => ({
          plantId: row.plantId,
          plantName: plantNameById.get(row.plantId) ?? "Unknown plant",
          damagedQuantity: String(row._sum.damagedQuantity ?? 0)
        }))
      },
      operationsSummary: {
        reversedProductionCount: reversedCount,
        productionWithOverridesCount: overrideCount,
        costedProductionCount: directCostTotals._count._all,
        totalMaterialCost: String(directCostTotals._sum.totalMaterialCost ?? 0),
        linkedLabourCost: String(directCostTotals._sum.labourCost ?? 0),
        knownDirectCost: String(directCostTotals._sum.totalDirectCost ?? 0)
      },
      labourCostSummary: {
        totalWageAmount: String(labourTotals._sum.wageAmount ?? 0),
        totalWorkerCount: Number(labourTotals._sum.workerCount ?? 0),
        totalEntries: labourTotals._count._all,
        plantWise: labourPlantWise.map((row) => ({
          plantId: row.plantId,
          plantName: plantNameById.get(row.plantId) ?? "Unknown plant",
          wageAmount: String(row._sum.wageAmount ?? 0),
          workerCount: Number(row._sum.workerCount ?? 0),
          entryCount: row._count._all
        }))
      }
    };
  }
}
