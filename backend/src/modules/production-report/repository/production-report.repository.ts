import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export type ProductionVarianceFilters = {
  tenantId: string;
  from: Date;
  toExclusive: Date;
  plantId?: string;
  plantIds?: string[];
  brickSizeId?: string;
  machineId?: string;
  shiftId?: string;
  supervisorUserId?: string;
};

function relationWhere(input: ProductionVarianceFilters): Prisma.ProductionWhereInput {
  return {
    tenantId: input.tenantId,
    productionDate: { gte: input.from, lt: input.toExclusive },
    ...(input.plantId
      ? { plantId: input.plantId }
      : input.plantIds
        ? { plantId: { in: input.plantIds } }
        : {}),
    ...(input.brickSizeId ? { brickSizeId: input.brickSizeId } : {}),
    ...(input.machineId ? { machineId: input.machineId } : {}),
    ...(input.shiftId ? { shiftId: input.shiftId } : {}),
    ...(input.supervisorUserId ? { supervisorUserId: input.supervisorUserId } : {})
  };
}

export class ProductionReportRepository {
  async varianceAggregates(input: ProductionVarianceFilters) {
    const baseWhere: Prisma.ProductionMaterialConsumptionWhereInput = {
      tenantId: input.tenantId,
      production: relationWhere(input)
    };

    const [allActual, comparable, overridden, productionCount] = await Promise.all([
      prisma.productionMaterialConsumption.groupBy({
        by: ["materialId", "unitId"],
        where: baseWhere,
        _sum: { quantityConsumed: true },
        _count: { _all: true }
      }),
      prisma.productionMaterialConsumption.groupBy({
        by: ["materialId", "unitId"],
        where: {
          ...baseWhere,
          calculatedQuantity: { not: null }
        },
        _sum: {
          quantityConsumed: true,
          calculatedQuantity: true
        },
        _count: { _all: true }
      }),
      prisma.productionMaterialConsumption.groupBy({
        by: ["materialId", "unitId"],
        where: {
          ...baseWhere,
          isOverridden: true
        },
        _count: { _all: true }
      }),
      prisma.production.count({
        where: relationWhere(input)
      })
    ]);

    const materialIds = [...new Set(allActual.map((row) => row.materialId))];
    const unitIds = [...new Set(allActual.map((row) => row.unitId))];

    const [materials, units] = await Promise.all([
      materialIds.length
        ? prisma.materialType.findMany({
            where: { tenantId: input.tenantId, id: { in: materialIds } },
            select: { id: true, name: true }
          })
        : Promise.resolve([]),
      unitIds.length
        ? prisma.unit.findMany({
            where: { tenantId: input.tenantId, id: { in: unitIds } },
            select: { id: true, name: true, code: true }
          })
        : Promise.resolve([])
    ]);

    return { allActual, comparable, overridden, productionCount, materials, units };
  }
}
