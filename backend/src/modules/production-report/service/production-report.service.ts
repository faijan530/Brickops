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

export class ProductionReportService {
  private readonly repo = new ProductionReportRepository();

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

    let summaryTotalActual = ZERO;
    let summaryComparableActual = ZERO;
    let summaryStandard = ZERO;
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

      summaryTotalActual = summaryTotalActual.plus(totalActual);
      summaryComparableActual = summaryComparableActual.plus(comparableActual);
      overrideRowCount += overrideCount;

      let variance: Prisma.Decimal | null = null;
      let variancePct: Prisma.Decimal | null = null;
      if (standard !== null) {
        const standardDecimal = decimal(standard);
        summaryStandard = summaryStandard.plus(standardDecimal);
        comparableGroupCount += 1;
        variance = comparableActual.minus(standardDecimal);
        variancePct = standardDecimal.isZero()
          ? null
          : variance.div(standardDecimal).mul(100);
      }

      const material = materialById.get(row.materialId);
      const unit = unitById.get(row.unitId);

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

    const totalVariance = summaryComparableActual.minus(summaryStandard);
    const summaryVariancePct =
      comparableGroupCount === 0 || summaryStandard.isZero()
        ? null
        : totalVariance.div(summaryStandard).mul(100).toDecimalPlaces(4);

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
        calculation: "variance = comparable actual consumption - calculated/standard consumption"
      },
      summary: {
        productionCount: data.productionCount,
        materialGroups: rows.length,
        comparableMaterialGroups: comparableGroupCount,
        totalActualQuantity: summaryTotalActual.toString(),
        comparableActualQuantity: summaryComparableActual.toString(),
        standardQuantity: comparableGroupCount ? summaryStandard.toString() : null,
        varianceQuantity: comparableGroupCount ? totalVariance.toString() : null,
        variancePct: summaryVariancePct?.toString() ?? null,
        overrideRows: overrideRowCount
      },
      rows
    };
  }
}
