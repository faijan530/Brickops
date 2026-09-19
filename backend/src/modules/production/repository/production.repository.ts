import { Prisma, ProductionLedgerType, ProductionReferenceType } from "@prisma/client";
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

  list(tenantId: string, page = 1, pageSize = 50, plantId?: string, plantIds?: string[]) {
    const where = {
      tenantId,
      ...(plantId ? { plantId } : {}),
      ...(plantIds && !plantId ? { plantId: { in: plantIds } } : {})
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
          directExpenseBreakdown: null,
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
