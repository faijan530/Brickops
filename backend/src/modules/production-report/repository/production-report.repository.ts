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
    status: "POSTED",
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
  async historyFilterOptions(input: {
    tenantId: string;
    plantId?: string;
    plantIds?: string[];
  }) {
    const where: Prisma.ProductionWhereInput = {
      tenantId: input.tenantId,
      ...(input.plantId
        ? { plantId: input.plantId }
        : input.plantIds
          ? { plantId: { in: input.plantIds } }
          : {})
    };

    const [bricks, recipes, machines, shifts, supervisors, legacyShifts] = await Promise.all([
      prisma.production.groupBy({ by: ["brickSizeId"], where, _count: { _all: true } }),
      prisma.production.groupBy({ by: ["recipeId"], where: { ...where, recipeId: { not: null } }, _count: { _all: true } }),
      prisma.production.groupBy({ by: ["machineId"], where: { ...where, machineId: { not: null } }, _count: { _all: true } }),
      prisma.production.groupBy({ by: ["shiftId"], where: { ...where, shiftId: { not: null } }, _count: { _all: true } }),
      prisma.production.groupBy({ by: ["supervisorUserId"], where: { ...where, supervisorUserId: { not: null } }, _count: { _all: true } }),
      prisma.production.groupBy({ by: ["shift"], where: { ...where, shift: { not: null } }, _count: { _all: true } })
    ]);

    const brickIds = bricks.map((row) => row.brickSizeId);
    const recipeIds = recipes.flatMap((row) => row.recipeId ? [row.recipeId] : []);
    const machineIds = machines.flatMap((row) => row.machineId ? [row.machineId] : []);
    const shiftIds = shifts.flatMap((row) => row.shiftId ? [row.shiftId] : []);
    const supervisorIds = supervisors.flatMap((row) => row.supervisorUserId ? [row.supervisorUserId] : []);

    const [brickRows, recipeRows, machineRows, shiftRows, supervisorRows] = await Promise.all([
      brickIds.length
        ? prisma.brickSize.findMany({
            where: { tenantId: input.tenantId, id: { in: brickIds } },
            select: { id: true, name: true, sizeLabel: true, status: true }
          })
        : Promise.resolve([]),
      recipeIds.length
        ? prisma.productionRecipe.findMany({
            where: { tenantId: input.tenantId, id: { in: recipeIds } },
            select: { id: true, name: true, isActive: true, version: true }
          })
        : Promise.resolve([]),
      machineIds.length
        ? prisma.productionMachine.findMany({
            where: { tenantId: input.tenantId, id: { in: machineIds } },
            select: { id: true, name: true, code: true, status: true }
          })
        : Promise.resolve([]),
      shiftIds.length
        ? prisma.productionShift.findMany({
            where: { tenantId: input.tenantId, id: { in: shiftIds } },
            select: { id: true, name: true, startTime: true, endTime: true, status: true }
          })
        : Promise.resolve([]),
      supervisorIds.length
        ? prisma.user.findMany({
            where: { tenantId: input.tenantId, id: { in: supervisorIds } },
            select: { id: true, fullName: true, status: true }
          })
        : Promise.resolve([])
    ]);

    return {
      bricks: brickRows,
      recipes: recipeRows,
      machines: machineRows,
      shifts: shiftRows,
      supervisors: supervisorRows,
      legacyShifts: legacyShifts.flatMap((row) => row.shift ? [row.shift] : []).sort()
    };
  }


  async directCostAggregates(input: ProductionVarianceFilters) {
    const productionFilter = relationWhere(input);
    const [v2Cost, legacyCost, v2Output] = await Promise.all([
      prisma.productionCostSnapshot.aggregate({
        where: {
          tenantId: input.tenantId,
          calculationVersion: { gte: 2 },
          production: productionFilter
        },
        _sum: {
          totalMaterialCost: true,
          labourCost: true,
          directExpenseCost: true,
          totalDirectCost: true
        },
        _count: { _all: true }
      }),
      prisma.productionCostSnapshot.aggregate({
        where: {
          tenantId: input.tenantId,
          OR: [{ calculationVersion: null }, { calculationVersion: { lt: 2 } }],
          production: productionFilter
        },
        _sum: { totalMaterialCost: true },
        _count: { _all: true }
      }),
      prisma.production.aggregate({
        where: {
          ...productionFilter,
          costSnapshot: { calculationVersion: { gte: 2 } }
        },
        _sum: { quantityProduced: true }
      })
    ]);
    return { v2Cost, legacyCost, v2Output };
  }

  async productivityAggregates(input: ProductionVarianceFilters) {
    const where = relationWhere(input);
    const rows = await prisma.production.groupBy({
      by: ["machineId", "shiftId", "supervisorUserId"],
      where,
      _sum: {
        quantityProduced: true,
        plannedQuantity: true
      },
      _count: { _all: true }
    });

    const machineIds = rows.flatMap((row) => row.machineId ? [row.machineId] : []);
    const shiftIds = rows.flatMap((row) => row.shiftId ? [row.shiftId] : []);
    const supervisorIds = rows.flatMap((row) => row.supervisorUserId ? [row.supervisorUserId] : []);

    const [machines, shifts, supervisors] = await Promise.all([
      machineIds.length
        ? prisma.productionMachine.findMany({
            where: { tenantId: input.tenantId, id: { in: machineIds } },
            select: { id: true, name: true, status: true }
          })
        : Promise.resolve([]),
      shiftIds.length
        ? prisma.productionShift.findMany({
            where: { tenantId: input.tenantId, id: { in: shiftIds } },
            select: { id: true, name: true, status: true }
          })
        : Promise.resolve([]),
      supervisorIds.length
        ? prisma.user.findMany({
            where: { tenantId: input.tenantId, id: { in: supervisorIds } },
            select: { id: true, fullName: true, status: true }
          })
        : Promise.resolve([])
    ]);

    return { rows, machines, shifts, supervisors };
  }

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
