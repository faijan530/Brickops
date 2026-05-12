import { prisma } from "../../../core/prisma/client";

export class MaterialLedgerRepository {
  list(input: {
    tenantId: string;
    plantId?: string;
    plantIds?: string[];
    materialId?: string;
    ledgerType?: "PURCHASE_IN" | "PRODUCTION_OUT" | "ADJUSTMENT" | "DAMAGE";
    page?: number;
    pageSize?: number;
  }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    return prisma.materialStockLedger.findMany({
      where: {
        tenantId: input.tenantId,
        ...(input.plantId ? { plantId: input.plantId } : {}),
        ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {}),
        ...(input.materialId ? { materialId: input.materialId } : {}),
        ...(input.ledgerType ? { ledgerType: input.ledgerType } : {})
      },
      include: {
        plant: true,
        material: { include: { unit: true } },
        createdByUser: { select: { id: true, fullName: true } }
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize
    });
  }
}
