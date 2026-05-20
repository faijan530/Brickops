import { Prisma, SalesLedgerType } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";

export class SalesLedgerService {
  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access sales ledger for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async listBySale(input: {
    tenantId: string;
    userId: string;
    saleId: string;
    page?: number;
    pageSize?: number;
    ledgerType?: SalesLedgerType;
    actorId?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }) {
    const sale = await prisma.sale.findFirst({ where: { tenantId: input.tenantId, id: input.saleId }, select: { id: true, plantId: true } });
    if (!sale) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
    const userPlants = await prisma.userPlant.findMany({ where: { tenantId: input.tenantId, userId: input.userId }, select: { plantId: true } });
    this.ensurePlantAccess(userPlants, sale.plantId);

    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const where: Prisma.SalesLedgerWhereInput = {
      tenantId: input.tenantId,
      saleId: input.saleId,
      ...(input.ledgerType ? { ledgerType: input.ledgerType } : {}),
      ...(input.actorId ? { createdBy: input.actorId } : {}),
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
              { referenceType: { contains: input.search, mode: "insensitive" } },
              { referenceId: { equals: input.search } }
            ]
          }
        : {})
    };

    const [rows, total] = await prisma.$transaction([
      prisma.salesLedger.findMany({
        where,
        include: { createdByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.salesLedger.count({ where })
    ]);

    return { rows, total, page, pageSize };
  }
}
