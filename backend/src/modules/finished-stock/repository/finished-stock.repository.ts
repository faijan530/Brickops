import { prisma } from "../../../core/prisma/client";

export class FinishedStockRepository {
  list(input: {
    tenantId: string;
    plantId?: string;
    plantIds?: string[];
    brickSizeId?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const where = {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : {}),
      ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {}),
      ...(input.brickSizeId ? { brickSizeId: input.brickSizeId } : {}),
      ...(input.search
        ? {
            OR: [
              { plant: { is: { name: { contains: input.search, mode: "insensitive" as const } } } },
              { brickSize: { is: { name: { contains: input.search, mode: "insensitive" as const } } } },
              { brickSize: { is: { sizeLabel: { contains: input.search, mode: "insensitive" as const } } } }
            ]
          }
        : {})
    };
    return prisma.finishedGoodsStock.findMany({
      where,
      include: {
        plant: true,
        brickSize: true
      },
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize
    });
  }

  getSummary(input: { tenantId: string; plantId?: string; plantIds?: string[] }) {
    const where = {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : {}),
      ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {})
    };
    return prisma.finishedGoodsStock.groupBy({
      by: ['brickSizeId'],
      where,
      _sum: {
        availableQuantity: true,
        damagedQuantity: true
      }
    });
  }

  listAvailability(input: { tenantId: string; plantId: string; brickSizeIds: string[] }) {
    return prisma.finishedGoodsStock.findMany({
      where: {
        tenantId: input.tenantId,
        plantId: input.plantId,
        brickSizeId: { in: input.brickSizeIds }
      },
      select: {
        brickSizeId: true,
        availableQuantity: true,
        damagedQuantity: true,
        updatedAt: true
      }
    });
  }
}
