import { ExpenseLedgerType, Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export class ExpenseLedgerRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  async list(input: {
    tenantId: string;
    plantIds?: string[];
    expenseId?: string;
    plantId?: string;
    categoryId?: string;
    ledgerType?: ExpenseLedgerType;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const where: Prisma.ExpenseLedgerWhereInput = {
      tenantId: input.tenantId,
      ...(input.expenseId ? { expenseId: input.expenseId } : {}),
      ...(input.plantId ? { plantId: input.plantId } : {}),
      ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {}),
      ...(input.categoryId ? { categoryId: input.categoryId } : {}),
      ...(input.ledgerType ? { ledgerType: input.ledgerType } : {}),
      ...(input.dateFrom || input.dateTo
        ? {
            createdAt: {
              ...(input.dateFrom ? { gte: new Date(input.dateFrom) } : {}),
              ...(input.dateTo ? { lte: new Date(input.dateTo) } : {})
            }
          }
        : {}),
      ...(input.search
        ? {
            OR: [
              { notes: { contains: input.search, mode: "insensitive" } },
              { paymentNotes: { contains: input.search, mode: "insensitive" } },
              { category: { name: { contains: input.search, mode: "insensitive" } } },
              { plant: { name: { contains: input.search, mode: "insensitive" } } }
            ]
          }
        : {})
    };

    const [rows, total] = await prisma.$transaction([
      prisma.expenseLedger.findMany({
        where,
        include: {
          plant: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
          expense: { select: { id: true, status: true } },
          createdByUser: { select: { id: true, fullName: true } }
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.expenseLedger.count({ where })
    ]);

    return { rows, total, page, pageSize };
  }
}
