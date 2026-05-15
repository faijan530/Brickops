import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export class LabourRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({
      where: { tenantId, userId },
      select: { plantId: true }
    });
  }

  list(input: {
    tenantId: string;
    page?: number;
    pageSize?: number;
    plantId?: string;
    plantIds?: string[];
    contractorName?: string;
    productionId?: string;
    search?: string;
  }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const where: Prisma.LabourEntryWhereInput = {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : {}),
      ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {}),
      ...(input.contractorName ? { contractorName: { contains: input.contractorName, mode: "insensitive" } } : {}),
      ...(input.productionId ? { productionId: input.productionId } : {}),
      ...(input.search
        ? {
            OR: [
              { labourGroupName: { contains: input.search, mode: "insensitive" } },
              { contractorName: { contains: input.search, mode: "insensitive" } },
              { createdByUser: { is: { fullName: { contains: input.search, mode: "insensitive" } } } },
              { notes: { contains: input.search, mode: "insensitive" } }
            ]
          }
        : {})
    };
    return prisma.labourEntry.findMany({
      where,
      include: {
        plant: true,
        production: { select: { id: true, productionDate: true, quantityProduced: true, brickSizeId: true } },
        createdByUser: { select: { id: true, fullName: true } }
      },
      orderBy: [{ workDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize
    });
  }

  summary(input: { tenantId: string; plantId?: string; plantIds?: string[]; contractorName?: string; productionId?: string }) {
    const where: Prisma.LabourEntryWhereInput = {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : {}),
      ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {}),
      ...(input.contractorName ? { contractorName: { contains: input.contractorName, mode: "insensitive" } } : {}),
      ...(input.productionId ? { productionId: input.productionId } : {})
    };

    return prisma.labourEntry.aggregate({
      where,
      _count: { _all: true },
      _sum: { wageAmount: true, workerCount: true }
    });
  }

  create(input: {
    tenantId: string;
    plantId: string;
    productionId?: string;
    contractorName?: string;
    labourGroupName: string;
    workerCount: number;
    workDate: Date;
    wageAmount: Prisma.Decimal;
    notes?: string;
    idempotencyKey: string;
    createdBy: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.labourEntry.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existing) return { entry: existing, reused: true };

      const { ipAddress, ...data } = input;
      const entry = await tx.labourEntry.create({ data });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "LABOUR_ENTRY_CREATED",
          entityType: "labour_entry",
          entityId: entry.id,
          newValue: entry as never,
          ipAddress
        }
      });

      return { entry, reused: false };
    });
  }
}
