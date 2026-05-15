import { Prisma, ProductionLedgerType, ProductionReferenceType } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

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
        materialConsumptions: {
          include: {
            material: { include: { unit: true } },
            unit: true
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
        materialConsumptions: {
          include: {
            material: { include: { unit: true } },
            unit: true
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
    idempotencyKey: string;
    createdBy: string;
    ipAddress?: string;
    materialConsumptions: Array<{
      materialId: string;
      unitId: string;
      quantityConsumed: Prisma.Decimal;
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
              quantityConsumed: mc.quantityConsumed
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
      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "PRODUCTION_CREATED",
          entityType: "production",
          entityId: production.id,
          newValue: production as never,
          ipAddress
        }
      });

      return { production, reused: false };
    });
  }
}
