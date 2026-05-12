import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export class MaterialAdjustmentRepository {
  createWithStockAndLedger(input: {
    tenantId: string;
    plantId: string;
    materialId: string;
    unitId: string;
    adjustmentType: "INCREMENT" | "DECREMENT";
    quantity: Prisma.Decimal;
    reason: string;
    notes?: string;
    idempotencyKey?: string;
    createdBy: string;
  }) {
    return prisma.$transaction(async (tx) => {
      if (input.idempotencyKey) {
        const existing = await tx.materialAdjustment.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
        if (existing) return { adjustment: existing, reused: true };
      }

      const key = {
        tenantId_plantId_materialId: { tenantId: input.tenantId, plantId: input.plantId, materialId: input.materialId }
      } as const;

      let updatedStock: { currentQuantity: Prisma.Decimal };
      if (input.adjustmentType === "INCREMENT") {
        try {
          updatedStock = await tx.materialStock.upsert({
            where: key,
            update: { currentQuantity: { increment: input.quantity }, unitId: input.unitId },
            create: {
              tenantId: input.tenantId,
              plantId: input.plantId,
              materialId: input.materialId,
              unitId: input.unitId,
              currentQuantity: input.quantity
            },
            select: { currentQuantity: true }
          });
        } catch (error) {
          const known = error as Prisma.PrismaClientKnownRequestError;
          if (known.code !== "P2002") throw error;
          updatedStock = await tx.materialStock.update({
            where: key,
            data: { currentQuantity: { increment: input.quantity }, unitId: input.unitId },
            select: { currentQuantity: true }
          });
        }
      } else {
        const decremented = await tx.materialStock.updateMany({
          where: {
            tenantId: input.tenantId,
            plantId: input.plantId,
            materialId: input.materialId,
            currentQuantity: { gte: input.quantity }
          },
          data: { currentQuantity: { decrement: input.quantity }, unitId: input.unitId }
        });
        if (decremented.count === 0) throw new Error("NEGATIVE_STOCK");
        updatedStock = await tx.materialStock.findUniqueOrThrow({
          where: key,
          select: { currentQuantity: true }
        });
      }

      const adjustment = await tx.materialAdjustment.create({ data: input });
      await tx.materialStockLedger.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          materialId: input.materialId,
          ledgerType: "ADJUSTMENT",
          referenceType: "ADJUSTMENT",
          referenceId: adjustment.id,
          quantity: input.adjustmentType === "INCREMENT" ? input.quantity : input.quantity.neg(),
          balanceAfter: updatedStock.currentQuantity,
          notes: `${input.reason}${input.notes ? `: ${input.notes}` : ""}`,
          createdBy: input.createdBy
        }
      });
      return { adjustment, reused: false };
    });
  }
}
