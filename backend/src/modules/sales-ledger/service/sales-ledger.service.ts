import { prisma } from "../../../core/prisma/client";

export class SalesLedgerService {
  listBySale(tenantId: string, saleId: string) {
    return prisma.salesLedger.findMany({ where: { tenantId, saleId }, orderBy: { createdAt: "asc" } });
  }
}
