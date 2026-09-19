import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import {
  assertOperationalPlantAccess,
  resolveOperationalPlantScope
} from "../../../shared/security/plant-scope";
import {
  resolveDashboardRange,
  type DashboardPeriod
} from "../../dashboard/utils/dashboard-period";
import { prisma } from "../../../core/prisma/client";
import { ProductionReportRepository } from "../repository/production-report.repository";

type VarianceInput = {
  tenantId: string;
  userId: string;
  period?: DashboardPeriod;
  dateFrom?: string;
  dateTo?: string;
  plantId?: string;
  brickSizeId?: string;
  machineId?: string;
  shiftId?: string;
  supervisorUserId?: string;
};

const ZERO = new Prisma.Decimal(0);

function decimal(value: Prisma.Decimal | null | undefined) {
  return value ?? ZERO;
}

type UnitAccumulator = {
  unitId: string;
  unitName: string | null;
  unitCode: string | null;
  totalActual: Prisma.Decimal;
  comparableActual: Prisma.Decimal;
  standard: Prisma.Decimal;
  comparableRows: number;
  overrideRows: number;
};

export class ProductionReportService {
  private readonly repo = new ProductionReportRepository();

  private async resolveScopeAndRange(input: VarianceInput, message: string) {
    const range = resolveDashboardRange({
      period: input.period,
      dateFrom: input.dateFrom,
      dateTo: input.dateTo
    });
    const scope = await resolveOperationalPlantScope(input.tenantId, input.userId);

    if (input.plantId) {
      const plant = await prisma.plant.findFirst({
        where: { tenantId: input.tenantId, id: input.plantId, deletedAt: null },
        select: { id: true }
      });
      if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
      assertOperationalPlantAccess(scope, input.plantId, message);
    }

    return { range, scope };
  }

  async historyFilterOptions(input: {
    tenantId: string;
    userId: string;
    plantId?: string;
  }) {
    const scope = await resolveOperationalPlantScope(input.tenantId, input.userId);
    if (input.plantId) {
      const plant = await prisma.plant.findFirst({
        where: { tenantId: input.tenantId, id: input.plantId, deletedAt: null },
        select: { id: true }
      });
      if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
      assertOperationalPlantAccess(
        scope,
        input.plantId,
        "You are not authorized to view production history filters for this plant"
      );
    }
    return this.repo.historyFilterOptions({
      tenantId: input.tenantId,
      plantId: input.plantId,
      plantIds: scope.allPlants ? undefined : scope.plantIds
    });
  }

  async directCost(input: VarianceInput) {
    const { range, scope } = await this.resolveScopeAndRange(
      input,
      "You are not authorized to view production cost for this plant"
    );
    const data = await this.repo.directCostAggregates({
      tenantId: input.tenantId,
      from: range.from,
      toExclusive: range.toExclusive,
      plantId: input.plantId,
      plantIds: scope.allPlants ? undefined : scope.plantIds,
      brickSizeId: input.brickSizeId,
      machineId: input.machineId,
      shiftId: input.shiftId,
      supervisorUserId: input.supervisorUserId
    });

    const v2Output = data.v2Output._sum.quantityProduced ?? ZERO;
    const v2DirectCost = data.v2Cost._sum.totalDirectCost ?? ZERO;
    const costPerBrick = v2Output.gt(0)
      ? v2DirectCost.div(v2Output).toDecimalPlaces(4)
      : null;

    return {
      metadata: {
        period: range.period,
        dateFrom: range.dateFrom,
        dateTo: range.dateTo,
        plantId: input.plantId ?? null,
        brickSizeId: input.brickSizeId ?? null,
        machineId: input.machineId ?? null,
        shiftId: input.shiftId ?? null,
        supervisorUserId: input.supervisorUserId ?? null,
        directExpensePolicy: "EXPLICIT_LINK_ONLY_NOT_AVAILABLE"
      },
      knownDirectCost: {
        productionCount: data.v2Cost._count._all,
        outputQuantity: v2Output.toString(),
        materialCost: (data.v2Cost._sum.totalMaterialCost ?? ZERO).toString(),
        linkedLabourCost: (data.v2Cost._sum.labourCost ?? ZERO).toString(),
        linkedDirectExpenseCost: data.v2Cost._sum.directExpenseCost?.toString() ?? null,
        totalDirectCost: v2DirectCost.toString(),
        costPerBrick: costPerBrick?.toString() ?? null
      },
      legacyMaterialOnly: {
        productionCount: data.legacyCost._count._all,
        materialCost: (data.legacyCost._sum.totalMaterialCost ?? ZERO).toString()
      }
    };
  }

  async productivity(input: VarianceInput) {
    const { range, scope } = await this.resolveScopeAndRange(
      input,
      "You are not authorized to view production productivity for this plant"
    );
    const data = await this.repo.productivityAggregates({
      tenantId: input.tenantId,
      from: range.from,
      toExclusive: range.toExclusive,
      plantId: input.plantId,
      plantIds: scope.allPlants ? undefined : scope.plantIds,
      brickSizeId: input.brickSizeId,
      machineId: input.machineId,
      shiftId: input.shiftId,
      supervisorUserId: input.supervisorUserId
    });

    const machineById = new Map(data.machines.map((row) => [row.id, row]));
    const shiftById = new Map(data.shifts.map((row) => [row.id, row]));
    const supervisorById = new Map(data.supervisors.map((row) => [row.id, row]));

    return {
      metadata: {
        period: range.period,
        dateFrom: range.dateFrom,
        dateTo: range.dateTo,
        plantId: input.plantId ?? null,
        brickSizeId: input.brickSizeId ?? null
      },
      rows: data.rows.map((row) => {
        const actual = row._sum.quantityProduced ?? ZERO;
        const planned = row._sum.plannedQuantity;
        return {
          machineId: row.machineId,
          machineName: row.machineId ? machineById.get(row.machineId)?.name ?? "Inactive machine" : null,
          shiftId: row.shiftId,
          shiftName: row.shiftId ? shiftById.get(row.shiftId)?.name ?? "Inactive shift" : null,
          supervisorUserId: row.supervisorUserId,
          supervisorName: row.supervisorUserId
            ? supervisorById.get(row.supervisorUserId)?.fullName ?? "Inactive supervisor"
            : null,
          productionCount: row._count._all,
          quantityProduced: actual.toString(),
          plannedQuantity: planned?.toString() ?? null,
          achievementPct:
            planned && !planned.isZero()
              ? actual.div(planned).mul(100).toDecimalPlaces(2).toString()
              : null
        };
      })
    };
  }

  async variance(input: VarianceInput) {
    const range = resolveDashboardRange({
      period: input.period,
      dateFrom: input.dateFrom,
      dateTo: input.dateTo
    });
    const scope = await resolveOperationalPlantScope(input.tenantId, input.userId);

    if (input.plantId) {
      const plant = await prisma.plant.findFirst({
        where: { tenantId: input.tenantId, id: input.plantId, deletedAt: null },
        select: { id: true }
      });
      if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
      assertOperationalPlantAccess(
        scope,
        input.plantId,
        "You are not authorized to view production variance for this plant"
      );
    }

    const data = await this.repo.varianceAggregates({
      tenantId: input.tenantId,
      from: range.from,
      toExclusive: range.toExclusive,
      plantId: input.plantId,
      plantIds: scope.allPlants ? undefined : scope.plantIds,
      brickSizeId: input.brickSizeId,
      machineId: input.machineId,
      shiftId: input.shiftId,
      supervisorUserId: input.supervisorUserId
    });

    const comparableByKey = new Map(
      data.comparable.map((row) => [`${row.materialId}:${row.unitId}`, row])
    );
    const overrideByKey = new Map(
      data.overridden.map((row) => [`${row.materialId}:${row.unitId}`, row._count._all])
    );
    const materialById = new Map(data.materials.map((row) => [row.id, row]));
    const unitById = new Map(data.units.map((row) => [row.id, row]));
    const unitSummary = new Map<string, UnitAccumulator>();

    let comparableGroupCount = 0;
    let overrideRowCount = 0;

    const rows = data.allActual.map((row) => {
      const key = `${row.materialId}:${row.unitId}`;
      const comparable = comparableByKey.get(key);
      const totalActual = decimal(row._sum.quantityConsumed);
      const comparableActual = decimal(comparable?._sum.quantityConsumed);
      const standard = comparable?._sum.calculatedQuantity ?? null;
      const manualActual = totalActual.minus(comparableActual);
      const overrideCount = overrideByKey.get(key) ?? 0;
      const material = materialById.get(row.materialId);
      const unit = unitById.get(row.unitId);

      overrideRowCount += overrideCount;

      let variance: Prisma.Decimal | null = null;
      let variancePct: Prisma.Decimal | null = null;
      if (standard !== null) {
        const standardDecimal = decimal(standard);
        comparableGroupCount += 1;
        variance = comparableActual.minus(standardDecimal);
        variancePct = standardDecimal.isZero()
          ? null
          : variance.div(standardDecimal).mul(100);
      }

      const accumulator = unitSummary.get(row.unitId) ?? {
        unitId: row.unitId,
        unitName: unit?.name ?? null,
        unitCode: unit?.code ?? null,
        totalActual: ZERO,
        comparableActual: ZERO,
        standard: ZERO,
        comparableRows: 0,
        overrideRows: 0
      };
      accumulator.totalActual = accumulator.totalActual.plus(totalActual);
      accumulator.overrideRows += overrideCount;
      if (standard !== null) {
        accumulator.comparableActual = accumulator.comparableActual.plus(comparableActual);
        accumulator.standard = accumulator.standard.plus(decimal(standard));
        accumulator.comparableRows += comparable?._count._all ?? 0;
      }
      unitSummary.set(row.unitId, accumulator);

      return {
        materialId: row.materialId,
        materialName: material?.name ?? "Material",
        unitId: row.unitId,
        unitName: unit?.name ?? null,
        unitCode: unit?.code ?? null,
        totalActualQuantity: totalActual.toString(),
        comparableActualQuantity: standard === null ? null : comparableActual.toString(),
        standardQuantity: standard === null ? null : decimal(standard).toString(),
        manualActualQuantity: manualActual.toString(),
        varianceQuantity: variance?.toString() ?? null,
        variancePct: variancePct?.toDecimalPlaces(4).toString() ?? null,
        comparableRows: comparable?._count._all ?? 0,
        totalRows: row._count._all,
        overrideRows: overrideCount
      };
    });

    const unitSummaries = [...unitSummary.values()].map((row) => {
      const variance = row.comparableActual.minus(row.standard);
      return {
        unitId: row.unitId,
        unitName: row.unitName,
        unitCode: row.unitCode,
        totalActualQuantity: row.totalActual.toString(),
        comparableActualQuantity: row.comparableRows ? row.comparableActual.toString() : null,
        standardQuantity: row.comparableRows ? row.standard.toString() : null,
        varianceQuantity: row.comparableRows ? variance.toString() : null,
        variancePct:
          row.comparableRows && !row.standard.isZero()
            ? variance.div(row.standard).mul(100).toDecimalPlaces(4).toString()
            : null,
        comparableRows: row.comparableRows,
        overrideRows: row.overrideRows
      };
    });

    return {
      metadata: {
        period: range.period,
        dateFrom: range.dateFrom,
        dateTo: range.dateTo,
        plantId: input.plantId ?? null,
        brickSizeId: input.brickSizeId ?? null,
        machineId: input.machineId ?? null,
        shiftId: input.shiftId ?? null,
        supervisorUserId: input.supervisorUserId ?? null,
        calculation: "variance = comparable actual consumption - calculated/standard consumption",
        quantityAggregation: "Quantities are never summed across different units."
      },
      summary: {
        productionCount: data.productionCount,
        materialGroups: rows.length,
        comparableMaterialGroups: comparableGroupCount,
        overrideRows: overrideRowCount,
        unitSummaries
      },
      rows
    };
  }
}
