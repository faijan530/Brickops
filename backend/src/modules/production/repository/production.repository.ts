import { Prisma, ProductionLedgerType, ProductionReferenceType } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { roundCostMoney, roundCostPerBrick } from "../../../shared/utils/decimal-policy";

export class ProductionRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({
      where: { tenantId, userId },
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
      // Idempotency check
      const existing = await tx.production.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existing) return { production: existing, reused: true };

      const { materialConsumptions, ipAddress, ...productionData } = input;

      // 1. Create Production Entry
      const production = await tx.production.create({
        data: {
          ...productionData,
          materialConsumptions: {
            create: materialConsumptions.map(mc => ({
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

      // 2. Deduct Raw Materials and Create Material Ledger
      for (const mc of materialConsumptions) {
        const stockKey = {
          tenantId_plantId_materialId: { tenantId: input.tenantId, plantId: input.plantId, materialId: mc.materialId }
        } as const;

        // Atomic guarded decrement prevents race-to-negative across concurrent production saves.
        const updated = await tx.materialStock.updateMany({
          where: {
            tenantId: input.tenantId,
            plantId: input.plantId,
            materialId: mc.materialId,
            currentQuantity: { gte: mc.quantityConsumed }
          },
          data: {
            currentQuantity: { decrement: mc.quantityConsumed }
          }
        });
        if (updated.count !== 1) {
          throw new Error(`Insufficient stock for material ID: ${mc.materialId}`);
        }
        const nextStock = await tx.materialStock.findUniqueOrThrow({ where: stockKey, select: { currentQuantity: true } });

        await tx.materialStockLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: input.plantId,
            materialId: mc.materialId,
            ledgerType: "PRODUCTION_OUT",
            referenceType: "PRODUCTION",
            referenceId: production.id,
            quantity: mc.quantityConsumed,
            balanceAfter: nextStock.currentQuantity,
            notes: `Consumed for production ID: ${production.id}`,
            createdBy: input.createdBy
          }
        });
      }

      // 3. Increase Finished Goods Stock
      const finishedStockKey = { tenantId_plantId_brickSizeId: { tenantId: input.tenantId, plantId: input.plantId, brickSizeId: input.brickSizeId } } as const;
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

      // 4. Create Production Ledger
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

      // 5. Audit Log
      const latestRates = await tx.materialPurchase.findMany({
        where: {
          tenantId: input.tenantId,
          materialId: { in: materialConsumptions.map((mc) => mc.materialId) }
        },
        orderBy: [{ purchaseDate: "desc" }, { createdAt: "desc" }]
      });
      const latestRateByMaterial = new Map<string, Prisma.Decimal>();
      for (const row of latestRates) {
        if (!latestRateByMaterial.has(row.materialId)) latestRateByMaterial.set(row.materialId, row.rate);
      }

      const materialBreakdown = materialConsumptions.map((mc) => {
        const rate = latestRateByMaterial.get(mc.materialId) ?? new Prisma.Decimal(0);
        const lineCost = rate.mul(mc.quantityConsumed);
        return {
          materialId: mc.materialId,
          quantityConsumed: mc.quantityConsumed.toString(),
          unitRate: rate.toString(),
          lineCost: roundCostMoney(lineCost).toString(),
          calculatedQuantity: mc.calculatedQuantity?.toString() ?? null,
          isOverridden: mc.isOverridden ?? false,
          overrideReason: mc.overrideReason ?? null,
          overrideActorId: mc.overrideActorId ?? null,
          overrideTimestamp: mc.overrideTimestamp?.toISOString() ?? null
        };
      });
      const totalMaterialCostRaw = materialBreakdown.reduce((acc, row) => acc.add(new Prisma.Decimal(row.lineCost)), new Prisma.Decimal(0));
      const totalMaterialCost = roundCostMoney(totalMaterialCostRaw);
      const costPerBrickRaw = input.quantityProduced.gt(0) ? totalMaterialCost.div(input.quantityProduced) : new Prisma.Decimal(0);
      const costPerBrick = roundCostPerBrick(costPerBrickRaw);

      await tx.productionCostSnapshot.create({
        data: {
          tenantId: input.tenantId,
          productionId: production.id,
          totalMaterialCost,
          costPerBrick,
          materialBreakdown: materialBreakdown as never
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
    quantityProduced: Prisma.Decimal;
    materialConsumptions: Array<{
      materialId: string;
      quantityConsumed: Prisma.Decimal;
      calculatedQuantity?: Prisma.Decimal;
      isOverridden?: boolean;
      overrideReason?: string;
    }>;
  }) {
    const latestRates = await prisma.materialPurchase.findMany({
      where: {
        tenantId: input.tenantId,
        materialId: { in: input.materialConsumptions.map((mc) => mc.materialId) }
      },
      orderBy: [{ purchaseDate: "desc" }, { createdAt: "desc" }]
    });
    const latestRateByMaterial = new Map<string, Prisma.Decimal>();
    for (const row of latestRates) {
      if (!latestRateByMaterial.has(row.materialId)) latestRateByMaterial.set(row.materialId, row.rate);
    }

    const materialBreakdown = input.materialConsumptions.map((mc) => {
      const rate = latestRateByMaterial.get(mc.materialId) ?? new Prisma.Decimal(0);
      const lineCost = roundCostMoney(rate.mul(mc.quantityConsumed));
      return {
        materialId: mc.materialId,
        quantityConsumed: mc.quantityConsumed.toString(),
        unitRate: rate.toString(),
        lineCost: lineCost.toString(),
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
      materialBreakdown
    };
  }
}
