import {
  MaterialStockLedgerType,
  Prisma,
  ProductionLedgerType,
  ProductionReferenceType,
  ProductionStatus
} from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { roundCostMoney, roundCostPerBrick } from "../../../shared/utils/decimal-policy";

type ProductionValueRow = {
  materialId: string;
  unitCostSnapshot: Prisma.Decimal | null;
  valueDelta: Prisma.Decimal;
  costMethod: string;
  isTrusted: boolean;
};

export type ListProductionFilters = {
  page?: number;
  pageSize?: number;
  plantId?: string;
  plantIds?: string[];
  from?: Date;
  toExclusive?: Date;
  brickSizeId?: string;
  recipeId?: string;
  machineId?: string;
  shiftId?: string;
  legacyShift?: string;
  supervisorUserId?: string;
  status?: ProductionStatus;
  hasMaterialOverride?: boolean;
};

type PreviewValueRow = {
  materialId: string;
  averageUnitCost: Prisma.Decimal;
  costMethod: string;
  isTrusted: boolean;
};

export class ProductionRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({
      where: {
        tenantId,
        userId,
        isActive: true,
        plant: { status: "ACTIVE", deletedAt: null }
      },
      select: { plantId: true }
    });
  }

  list(tenantId: string, filters: ListProductionFilters = {}) {
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 50;
    const where: Prisma.ProductionWhereInput = {
      tenantId,
      ...(filters.plantId ? { plantId: filters.plantId } : {}),
      ...(filters.plantIds && !filters.plantId ? { plantId: { in: filters.plantIds } } : {}),
      ...(filters.from || filters.toExclusive
        ? {
            productionDate: {
              ...(filters.from ? { gte: filters.from } : {}),
              ...(filters.toExclusive ? { lt: filters.toExclusive } : {})
            }
          }
        : {}),
      ...(filters.brickSizeId ? { brickSizeId: filters.brickSizeId } : {}),
      ...(filters.recipeId ? { recipeId: filters.recipeId } : {}),
      ...(filters.machineId ? { machineId: filters.machineId } : {}),
      ...(filters.shiftId ? { shiftId: filters.shiftId } : {}),
      ...(filters.legacyShift ? { shift: filters.legacyShift } : {}),
      ...(filters.supervisorUserId ? { supervisorUserId: filters.supervisorUserId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.hasMaterialOverride === true
        ? { materialConsumptions: { some: { isOverridden: true } } }
        : filters.hasMaterialOverride === false
          ? { materialConsumptions: { none: { isOverridden: true } } }
          : {})
    };
    return prisma.production.findMany({
      where,
      include: {
        plant: true,
        brickSize: true,
        createdByUser: { select: { id: true, fullName: true } },
        machine: { select: { id: true, name: true, code: true, status: true } },
        structuredShift: { select: { id: true, name: true, startTime: true, endTime: true, status: true } },
        supervisor: { select: { id: true, fullName: true, status: true } },
        correction: { select: { id: true, status: true } },
        correctionOf: { select: { id: true, status: true } },
        recipe: true,
        costSnapshot: true,
        materialConsumptions: {
          include: {
            material: { include: { unit: true } },
            unit: true,
            overrideActor: { select: { id: true, fullName: true } }
          }
        }
      },
      orderBy: [{ productionDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize
    });
  }

  findById(tenantId: string, id: string) {
    return prisma.production.findFirst({
      where: { tenantId, id },
      include: {
        plant: true,
        brickSize: true,
        createdByUser: { select: { id: true, fullName: true } },
        machine: { select: { id: true, name: true, code: true, status: true } },
        structuredShift: { select: { id: true, name: true, startTime: true, endTime: true, status: true } },
        supervisor: { select: { id: true, fullName: true, status: true } },
        correction: { select: { id: true, status: true } },
        correctionOf: { select: { id: true, status: true } },
        recipe: true,
        costSnapshot: true,
        materialConsumptions: {
          include: {
            material: { include: { unit: true } },
            unit: true,
            overrideActor: { select: { id: true, fullName: true } }
          }
        }
      }
    });
  }

  createWithTransaction(input: {
    tenantId: string;
    plantId: string;
    brickSizeId: string;
    productionDate: Date;
    shift?: string;
    machineId?: string;
    machineName?: string;
    shiftId?: string;
    shiftName?: string;
    supervisorUserId?: string;
    supervisorName?: string;
    plannedQuantity?: Prisma.Decimal;
    correctionOfProductionId?: string;
    quantityProduced: Prisma.Decimal;
    notes?: string;
    recipeId?: string;
    recipeName?: string;
    recipeVersion?: number;
    idempotencyKey: string;
    createdBy: string;
    ipAddress?: string;
    materialConsumptions: Array<{
      materialId: string;
      unitId: string;
      quantityConsumed: Prisma.Decimal;
      calculatedQuantity?: Prisma.Decimal;
      isOverridden?: boolean;
      overrideReason?: string;
      overrideActorId?: string;
      overrideTimestamp?: Date;
    }>;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.production.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existing) return { production: existing, reused: true };

      const { materialConsumptions, ipAddress, ...productionData } = input;
      const consumedStocks: Array<{
        materialId: string;
        quantityConsumed: Prisma.Decimal;
        balanceAfter: Prisma.Decimal;
      }> = [];

      // Lock all material valuation pools in deterministic order. This serializes purchase/production/material-sale
      // value mutations for the same plant/material without reducing concurrency across unrelated materials.
      for (const materialId of [...new Set(materialConsumptions.map((row) => row.materialId))].sort()) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`material-value:${input.tenantId}:${input.plantId}:${materialId}`}, 0))`;
      }

      // 1. Validate and deduct raw materials. The MaterialStockLedger trigger snapshots moving-average cost/value.
      for (const mc of materialConsumptions) {
        const stockKey = {
          tenantId_plantId_materialId: { tenantId: input.tenantId, plantId: input.plantId, materialId: mc.materialId }
        } as const;

        const updated = await tx.materialStock.updateMany({
          where: {
            tenantId: input.tenantId,
            plantId: input.plantId,
            materialId: mc.materialId,
            currentQuantity: { gte: mc.quantityConsumed }
          },
          data: { currentQuantity: { decrement: mc.quantityConsumed } }
        });
        if (updated.count !== 1) {
          const [materialRow, stockRow] = await Promise.all([
            tx.materialType.findUnique({
              where: { id: mc.materialId },
              select: { name: true, unit: { select: { code: true, name: true } } }
            }),
            tx.materialStock.findUnique({ where: stockKey, select: { currentQuantity: true } })
          ]);
          const materialName = materialRow?.name ?? "selected material";
          const unitLabel = materialRow?.unit?.code ?? materialRow?.unit?.name ?? "";
          const available = Number(stockRow?.currentQuantity ?? 0);
          const required = Number(mc.quantityConsumed);
          const suffix = unitLabel ? ` ${unitLabel}` : "";
          throw new AppError(
            `Insufficient stock for ${materialName}. Available: ${available}${suffix}, Required: ${required}${suffix}`,
            400,
            "INSUFFICIENT_STOCK",
            { userMessage: `Insufficient stock for ${materialName} (Available: ${available}${suffix}, Required: ${required}${suffix})` }
          );
        }
        const nextStock = await tx.materialStock.findUniqueOrThrow({ where: stockKey, select: { currentQuantity: true } });
        consumedStocks.push({ materialId: mc.materialId, quantityConsumed: mc.quantityConsumed, balanceAfter: nextStock.currentQuantity });
      }

      // 2. Create Production Entry.
      const production = await tx.production.create({
        data: {
          ...productionData,
          materialConsumptions: {
            create: materialConsumptions.map((mc) => ({
              tenantId: input.tenantId,
              materialId: mc.materialId,
              unitId: mc.unitId,
              quantityConsumed: mc.quantityConsumed,
              calculatedQuantity: mc.calculatedQuantity,
              isOverridden: mc.isOverridden ?? false,
              overrideReason: mc.overrideReason,
              overrideActorId: mc.overrideActorId,
              overrideTimestamp: mc.overrideTimestamp
            }))
          }
        }
      });

      // 3. Create material quantity ledger. The database trigger writes InventoryValueLedger from the valuation pool.
      for (const stock of consumedStocks) {
        await tx.materialStockLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: input.plantId,
            materialId: stock.materialId,
            ledgerType: "PRODUCTION_OUT",
            referenceType: "PRODUCTION",
            referenceId: production.id,
            quantity: stock.quantityConsumed,
            balanceAfter: stock.balanceAfter,
            notes: `Consumed for production ID: ${production.id}`,
            createdBy: input.createdBy
          }
        });
      }

      // 4. Increase finished goods stock.
      const finishedStockKey = {
        tenantId_plantId_brickSizeId: { tenantId: input.tenantId, plantId: input.plantId, brickSizeId: input.brickSizeId }
      } as const;
      let nextFinishedStock;
      try {
        nextFinishedStock = await tx.finishedGoodsStock.upsert({
          where: finishedStockKey,
          update: { availableQuantity: { increment: input.quantityProduced } },
          create: { tenantId: input.tenantId, plantId: input.plantId, brickSizeId: input.brickSizeId, availableQuantity: input.quantityProduced }
        });
      } catch (error) {
        const known = error as Prisma.PrismaClientKnownRequestError;
        if (known.code !== "P2002") throw error;
        nextFinishedStock = await tx.finishedGoodsStock.update({
          where: finishedStockKey,
          data: { availableQuantity: { increment: input.quantityProduced } }
        });
      }

      // 5. Create finished goods quantity ledger.
      await tx.productionLedger.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          brickSizeId: input.brickSizeId,
          ledgerType: ProductionLedgerType.PRODUCTION_IN,
          referenceType: ProductionReferenceType.PRODUCTION,
          referenceId: production.id,
          quantity: input.quantityProduced,
          balanceAfter: nextFinishedStock.availableQuantity,
          notes: input.notes,
          createdBy: input.createdBy
        }
      });

      // 6. Build the immutable production cost snapshot from the exact inventory value movements created above.
      // Never derive a posted production from a later/latest purchase rate.
      const valueRows = await tx.$queryRaw<ProductionValueRow[]>(Prisma.sql`
        SELECT "materialId", "unitCostSnapshot", "valueDelta", "costMethod", "isTrusted"
        FROM "InventoryValueLedger"
        WHERE "tenantId" = ${input.tenantId}::uuid
          AND "referenceType" = 'PRODUCTION'
          AND "referenceId" = ${production.id}::uuid
        ORDER BY "createdAt" ASC, "id" ASC
      `);
      const valueByMaterial = new Map(valueRows.map((row) => [row.materialId, row]));

      const materialBreakdown = materialConsumptions.map((mc) => {
        const valueRow = valueByMaterial.get(mc.materialId);
        if (!valueRow || valueRow.unitCostSnapshot === null) {
          throw new AppError(
            `Inventory valuation is missing for material ${mc.materialId}. Confirm its valuation baseline before posting production.`,
            409,
            "PRODUCTION_COST_VALUATION_MISSING"
          );
        }
        const unitCost = valueRow.unitCostSnapshot;
        const lineCost = valueRow.valueDelta.abs();
        return {
          materialId: mc.materialId,
          quantityConsumed: mc.quantityConsumed.toString(),
          unitRate: unitCost.toString(),
          averageUnitCost: unitCost.toString(),
          lineCost: roundCostMoney(lineCost).toString(),
          costMethod: valueRow.costMethod,
          costTrusted: valueRow.isTrusted,
          calculatedQuantity: mc.calculatedQuantity?.toString() ?? null,
          isOverridden: mc.isOverridden ?? false,
          overrideReason: mc.overrideReason ?? null,
          overrideActorId: mc.overrideActorId ?? null,
          overrideTimestamp: mc.overrideTimestamp?.toISOString() ?? null
        };
      });
      const totalMaterialCostRaw = materialBreakdown.reduce(
        (acc, row) => acc.add(new Prisma.Decimal(row.lineCost)),
        new Prisma.Decimal(0)
      );
      const totalMaterialCost = roundCostMoney(totalMaterialCostRaw);
      const costPerBrickRaw = input.quantityProduced.gt(0) ? totalMaterialCost.div(input.quantityProduced) : new Prisma.Decimal(0);
      const costPerBrick = roundCostPerBrick(costPerBrickRaw);

      await tx.productionCostSnapshot.create({
        data: {
          tenantId: input.tenantId,
          productionId: production.id,
          totalMaterialCost,
          costPerBrick,
          materialBreakdown: materialBreakdown as never,
          labourCost: new Prisma.Decimal(0),
          directExpenseCost: null,
          totalDirectCost: totalMaterialCost,
          directCostPerBrick: costPerBrick,
          labourBreakdown: [],
          directExpenseBreakdown: Prisma.JsonNull,
          calculationVersion: 2,
          costCoverage: "MATERIAL_PLUS_LINKED_LABOUR"
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "PRODUCTION_CREATED",
          entityType: "production",
          entityId: production.id,
          newValue: {
            ...production,
            recipeId: input.recipeId ?? null,
            recipeName: input.recipeName ?? null,
            recipeVersion: input.recipeVersion ?? null,
            materialConsumptions: materialBreakdown
          } as never,
          ipAddress
        }
      });

      return { production, reused: false };
    });
  }

  async reverse(input: {
    tenantId: string;
    productionId: string;
    userId: string;
    reason: string;
    idempotencyKey: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`production-reversal:${input.tenantId}:${input.productionId}`}, 0))`;
      await tx.$executeRaw`SELECT "id" FROM "Production" WHERE "tenantId" = ${input.tenantId}::uuid AND "id" = ${input.productionId}::uuid FOR UPDATE`;

      const production = await tx.production.findFirst({
        where: { tenantId: input.tenantId, id: input.productionId },
        include: {
          materialConsumptions: true,
          costSnapshot: true
        }
      });
      if (!production) {
        throw new AppError("Production not found", 404, "PRODUCTION_NOT_FOUND");
      }

      if (production.status === ProductionStatus.REVERSED) {
        if (production.reversalIdempotencyKey === input.idempotencyKey) {
          return { production, reused: true };
        }
        throw new AppError(
          "Production is already reversed",
          409,
          "PRODUCTION_ALREADY_REVERSED"
        );
      }

      const originalLedger = await tx.productionLedger.findFirst({
        where: {
          tenantId: input.tenantId,
          referenceType: ProductionReferenceType.PRODUCTION,
          referenceId: production.id,
          ledgerType: ProductionLedgerType.PRODUCTION_IN
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }]
      });
      if (!originalLedger) {
        throw new AppError(
          "Original production stock ledger is missing",
          409,
          "PRODUCTION_REVERSAL_LEDGER_MISSING"
        );
      }

      const stockKey = {
        tenantId_plantId_brickSizeId: {
          tenantId: input.tenantId,
          plantId: production.plantId,
          brickSizeId: production.brickSizeId
        }
      } as const;

      await tx.$executeRaw`
        SELECT "id"
        FROM "FinishedGoodsStock"
        WHERE "tenantId" = ${input.tenantId}::uuid
          AND "plantId" = ${production.plantId}::uuid
          AND "brickSizeId" = ${production.brickSizeId}::uuid
        FOR UPDATE
      `;

      const finishedStock = await tx.finishedGoodsStock.findUnique({
        where: stockKey
      });
      if (!finishedStock || finishedStock.availableQuantity.lt(production.quantityProduced)) {
        throw new AppError(
          "Produced stock is no longer fully available for reversal",
          409,
          "PRODUCTION_REVERSAL_STOCK_CONFLICT",
          {
            userMessage: `Produced stock is no longer fully available. Available: ${finishedStock?.availableQuantity.toString() ?? "0"}, required for reversal: ${production.quantityProduced.toString()}.`
          }
        );
      }

      const laterLedgers = await tx.productionLedger.findMany({
        where: {
          tenantId: input.tenantId,
          plantId: production.plantId,
          brickSizeId: production.brickSizeId,
          createdAt: { gte: originalLedger.createdAt },
          NOT: { id: originalLedger.id }
        },
        select: {
          id: true,
          ledgerType: true,
          referenceType: true,
          referenceId: true,
          quantity: true,
          createdAt: true
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }]
      });

      const adjustmentIds = laterLedgers
        .filter(
          (row) =>
            row.ledgerType === ProductionLedgerType.ADJUSTMENT &&
            row.referenceType === ProductionReferenceType.ADJUSTMENT &&
            row.referenceId
        )
        .map((row) => row.referenceId as string);

      const adjustments = adjustmentIds.length
        ? await tx.finishedGoodsAdjustment.findMany({
            where: {
              tenantId: input.tenantId,
              id: { in: adjustmentIds }
            },
            select: { id: true, adjustmentType: true }
          })
        : [];
      const decrementAdjustmentIds = new Set(
        adjustments
          .filter((row) => row.adjustmentType === "DECREMENT")
          .map((row) => row.id)
      );

      const consumingMovement = laterLedgers.find((row) => {
        if (row.ledgerType === ProductionLedgerType.SALE_OUT) return true;
        if (row.ledgerType === ProductionLedgerType.DAMAGE_OUT) return true;
        if (row.ledgerType === ProductionLedgerType.PRODUCTION_REVERSAL) return true;
        if (row.ledgerType === ProductionLedgerType.ADJUSTMENT) {
          if (
            row.referenceType === ProductionReferenceType.ADJUSTMENT &&
            row.referenceId &&
            decrementAdjustmentIds.has(row.referenceId)
          ) {
            return true;
          }
          if (
            row.referenceType !== ProductionReferenceType.ADJUSTMENT &&
            row.referenceType !== ProductionReferenceType.SALE
          ) {
            return true;
          }
        }
        return false;
      });

      if (consumingMovement) {
        throw new AppError(
          "Production cannot be reversed because finished stock was consumed after this production",
          409,
          "PRODUCTION_REVERSAL_STOCK_CONFLICT",
          {
            userMessage: `Production cannot be reversed because a later ${consumingMovement.ledgerType} stock movement consumed this brick stock.`
          }
        );
      }

      const decremented = await tx.finishedGoodsStock.updateMany({
        where: {
          tenantId: input.tenantId,
          plantId: production.plantId,
          brickSizeId: production.brickSizeId,
          availableQuantity: { gte: production.quantityProduced }
        },
        data: {
          availableQuantity: { decrement: production.quantityProduced }
        }
      });
      if (decremented.count !== 1) {
        throw new AppError(
          "Produced stock changed during reversal",
          409,
          "PRODUCTION_REVERSAL_STOCK_CONFLICT"
        );
      }
      const nextFinishedStock = await tx.finishedGoodsStock.findUniqueOrThrow({
        where: stockKey
      });

      for (const consumption of [...production.materialConsumptions].sort((a, b) =>
        a.materialId.localeCompare(b.materialId)
      )) {
        const materialStockKey = {
          tenantId_plantId_materialId: {
            tenantId: input.tenantId,
            plantId: production.plantId,
            materialId: consumption.materialId
          }
        } as const;

        const restored = await tx.materialStock.upsert({
          where: materialStockKey,
          update: {
            currentQuantity: { increment: consumption.quantityConsumed }
          },
          create: {
            tenantId: input.tenantId,
            plantId: production.plantId,
            materialId: consumption.materialId,
            unitId: consumption.unitId,
            currentQuantity: consumption.quantityConsumed
          }
        });

        await tx.materialStockLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: production.plantId,
            materialId: consumption.materialId,
            ledgerType: MaterialStockLedgerType.PRODUCTION_REVERSAL_IN,
            referenceType: "PRODUCTION",
            referenceId: production.id,
            quantity: consumption.quantityConsumed,
            balanceAfter: restored.currentQuantity,
            notes: `Production reversal: ${input.reason}`,
            createdBy: input.userId
          }
        });
      }

      await tx.productionLedger.create({
        data: {
          tenantId: input.tenantId,
          plantId: production.plantId,
          brickSizeId: production.brickSizeId,
          ledgerType: ProductionLedgerType.PRODUCTION_REVERSAL,
          referenceType: ProductionReferenceType.PRODUCTION,
          referenceId: production.id,
          quantity: production.quantityProduced,
          balanceAfter: nextFinishedStock.availableQuantity,
          notes: `Production reversal: ${input.reason}`,
          createdBy: input.userId
        }
      });

      const reversedAt = new Date();
      const updated = await tx.production.update({
        where: { id: production.id },
        data: {
          status: ProductionStatus.REVERSED,
          reversalReason: input.reason,
          reversalIdempotencyKey: input.idempotencyKey,
          reversedAt,
          reversedBy: input.userId
        }
      });

      if (production.costSnapshot) {
        await tx.productionCostSnapshot.update({
          where: { productionId: production.id },
          data: {
            reversedAt,
            reversalReason: input.reason
          }
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "PRODUCTION_REVERSED",
          entityType: "production",
          entityId: production.id,
          oldValue: {
            status: production.status,
            quantityProduced: production.quantityProduced.toString()
          } as never,
          newValue: {
            status: ProductionStatus.REVERSED,
            reason: input.reason,
            reversalIdempotencyKey: input.idempotencyKey
          } as never,
          ipAddress: input.ipAddress
        }
      });

      return { production: updated, reused: false };
    }, { maxWait: 10000, timeout: 25000 });
  }

  async previewCost(input: {
    tenantId: string;
    plantId: string;
    quantityProduced: Prisma.Decimal;
    materialConsumptions: Array<{
      materialId: string;
      quantityConsumed: number;
      calculatedQuantity?: number;
      isOverridden?: boolean;
      overrideReason?: string;
    }>;
  }) {
    const materialIds = [...new Set(input.materialConsumptions.map((mc) => mc.materialId))];
    const valuationRows = materialIds.length
      ? await prisma.$queryRaw<PreviewValueRow[]>(Prisma.sql`
          SELECT "materialId", "averageUnitCost", "costMethod", "isTrusted"
          FROM "MaterialInventoryValuation"
          WHERE "tenantId" = ${input.tenantId}::uuid
            AND "plantId" = ${input.plantId}::uuid
            AND "materialId" IN (${Prisma.join(materialIds.map((id) => Prisma.sql`${id}::uuid`))})
        `)
      : [];
    const valuationByMaterial = new Map(valuationRows.map((row) => [row.materialId, row]));

    const materialBreakdown = input.materialConsumptions.map((mc) => {
      const valuation = valuationByMaterial.get(mc.materialId);
      if (!valuation) {
        throw new AppError(
          `Inventory valuation is missing for material ${mc.materialId}. Confirm its valuation baseline first.`,
          409,
          "PRODUCTION_COST_VALUATION_MISSING"
        );
      }
      const lineCost = roundCostMoney(valuation.averageUnitCost.mul(mc.quantityConsumed));
      return {
        materialId: mc.materialId,
        quantityConsumed: mc.quantityConsumed.toString(),
        unitRate: valuation.averageUnitCost.toString(),
        averageUnitCost: valuation.averageUnitCost.toString(),
        lineCost: lineCost.toString(),
        costMethod: valuation.costMethod,
        costTrusted: valuation.isTrusted,
        calculatedQuantity: mc.calculatedQuantity?.toString() ?? null,
        isOverridden: mc.isOverridden ?? false,
        overrideReason: mc.overrideReason ?? null
      };
    });

    const totalMaterialCost = roundCostMoney(
      materialBreakdown.reduce((acc, row) => acc.add(new Prisma.Decimal(row.lineCost)), new Prisma.Decimal(0))
    );
    const costPerBrick = roundCostPerBrick(
      input.quantityProduced.gt(0) ? totalMaterialCost.div(input.quantityProduced) : new Prisma.Decimal(0)
    );

    return {
      totalMaterialCost: totalMaterialCost.toString(),
      costPerBrick: costPerBrick.toString(),
      materialBreakdown,
      costTrusted: materialBreakdown.every((row) => row.costTrusted)
    };
  }
}
