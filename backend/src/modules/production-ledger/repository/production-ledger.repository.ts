import { prisma } from "../../../core/prisma/client";
import { Prisma, ProductionLedgerType, ProductionReferenceType } from "@prisma/client";

export class ProductionLedgerRepository {
  list(input: {
    tenantId: string;
    page?: number;
    pageSize?: number;
    plantId?: string;
    brickSizeId?: string;
    plantIds?: string[];
    ledgerType?: ProductionLedgerType;
    search?: string;
    referenceId?: string;
  }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const where: Prisma.ProductionLedgerWhereInput = {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : {}),
      ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {}),
      ...(input.brickSizeId ? { brickSizeId: input.brickSizeId } : {}),
      ...(input.ledgerType ? { ledgerType: input.ledgerType } : {}),
      ...(input.referenceId ? { referenceId: input.referenceId } : {}),
      ...(input.search
        ? {
            OR: [
              { brickSize: { is: { name: { contains: input.search, mode: "insensitive" } } } },
              { brickSize: { is: { sizeLabel: { contains: input.search, mode: "insensitive" } } } },
              { createdByUser: { is: { fullName: { contains: input.search, mode: "insensitive" } } } },
              { notes: { contains: input.search, mode: "insensitive" } }
            ]
          }
        : {})
    };
    return prisma.productionLedger.findMany({
      where,
      include: {
        plant: true,
        brickSize: true,
        createdByUser: { select: { id: true, fullName: true } }
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize
    });
  }

  createAdjustment(input: {
    tenantId: string;
    plantId: string;
    brickSizeId: string;
    adjustmentType: "INCREMENT" | "DECREMENT";
    quantity: Prisma.Decimal;
    reason: string;
    notes?: string;
    idempotencyKey: string;
    createdBy: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.finishedGoodsAdjustment.findFirst({
        where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey }
      });
      if (existing) {
        const existingLedger = await tx.productionLedger.findFirst({
          where: {
            tenantId: input.tenantId,
            referenceType: ProductionReferenceType.ADJUSTMENT,
            referenceId: existing.id
          },
          include: {
            plant: true,
            brickSize: true,
            createdByUser: { select: { id: true, fullName: true } }
          }
        });
        return { adjustment: existing, ledger: existingLedger, reused: true };
      }

      const adjustment = await tx.finishedGoodsAdjustment.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          brickSizeId: input.brickSizeId,
          adjustmentType: input.adjustmentType,
          quantity: input.quantity,
          reason: input.reason,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey,
          createdBy: input.createdBy
        }
      });

      const stockKey = {
        tenantId_plantId_brickSizeId: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          brickSizeId: input.brickSizeId
        }
      } as const;

      let nextStock;
      if (input.adjustmentType === "INCREMENT") {
        nextStock = await tx.finishedGoodsStock.upsert({
          where: stockKey,
          update: { availableQuantity: { increment: input.quantity } },
          create: { tenantId: input.tenantId, plantId: input.plantId, brickSizeId: input.brickSizeId, availableQuantity: input.quantity }
        });
      } else {
        const decremented = await tx.finishedGoodsStock.updateMany({
          where: {
            tenantId: input.tenantId,
            plantId: input.plantId,
            brickSizeId: input.brickSizeId,
            availableQuantity: { gte: input.quantity }
          },
          data: { availableQuantity: { decrement: input.quantity } }
        });
        if (decremented.count !== 1) {
          throw new Error("Insufficient finished goods stock for adjustment");
        }
        nextStock = await tx.finishedGoodsStock.findUniqueOrThrow({ where: stockKey });
      }

      const ledger = await tx.productionLedger.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          brickSizeId: input.brickSizeId,
          ledgerType: ProductionLedgerType.ADJUSTMENT,
          referenceType: ProductionReferenceType.ADJUSTMENT,
          referenceId: adjustment.id,
          quantity: input.quantity,
          balanceAfter: nextStock.availableQuantity,
          notes: input.notes ?? input.reason,
          createdBy: input.createdBy
        },
        include: {
          plant: true,
          brickSize: true,
          createdByUser: { select: { id: true, fullName: true } }
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "FINISHED_GOODS_ADJUSTMENT_CREATED",
          entityType: "finished_goods_adjustment",
          entityId: adjustment.id,
          newValue: adjustment as never,
          ipAddress: input.ipAddress
        }
      });

      return { adjustment, ledger, reused: false };
    });
  }
}
