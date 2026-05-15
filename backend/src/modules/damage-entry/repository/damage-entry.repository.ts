import { Prisma, ProductionLedgerType, ProductionReferenceType } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export class DamageEntryRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({
      where: { tenantId, userId },
      select: { plantId: true }
    });
  }

  create(input: {
    tenantId: string;
    plantId: string;
    brickSizeId: string;
    quantity: Prisma.Decimal;
    reason: string;
    notes?: string;
    idempotencyKey: string;
    createdBy: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.damagedBrick.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existing) return { entry: existing, reused: true };

      const finishedStockKey = { tenantId_plantId_brickSizeId: { tenantId: input.tenantId, plantId: input.plantId, brickSizeId: input.brickSizeId } } as const;

      const { ipAddress, ...data } = input;
      const entry = await tx.damagedBrick.create({ data });

      const decremented = await tx.finishedGoodsStock.updateMany({
        where: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          brickSizeId: input.brickSizeId,
          availableQuantity: { gte: input.quantity }
        },
        data: {
          availableQuantity: { decrement: input.quantity },
          damagedQuantity: { increment: input.quantity }
        }
      });
      if (decremented.count !== 1) {
        throw new Error("Insufficient finished goods stock for damage entry");
      }
      const nextFinishedStock = await tx.finishedGoodsStock.findUniqueOrThrow({ where: finishedStockKey, select: { availableQuantity: true } });

      await tx.productionLedger.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          brickSizeId: input.brickSizeId,
          ledgerType: ProductionLedgerType.DAMAGE_OUT,
          referenceType: ProductionReferenceType.DAMAGE,
          referenceId: entry.id,
          quantity: input.quantity,
          balanceAfter: nextFinishedStock.availableQuantity,
          notes: input.notes,
          createdBy: input.createdBy
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "DAMAGED_BRICK_ENTRY_CREATED",
          entityType: "damaged_brick",
          entityId: entry.id,
          newValue: entry as never,
          ipAddress
        }
      });

      return { entry, reused: false };
    });
  }
}
