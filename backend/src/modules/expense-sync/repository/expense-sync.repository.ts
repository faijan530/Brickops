import { prisma } from "../../../core/prisma/client";

export class ExpenseSyncRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  getCategories(tenantId: string) {
    return prisma.expenseCategory.findMany({
      where: { tenantId, status: "ACTIVE", deletedAt: null },
      orderBy: [{ updatedAt: "desc" }, { name: "asc" }]
    });
  }
}
