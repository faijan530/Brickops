import { prisma } from "../../../core/prisma/client";

export class ExpenseCategoryRepository {
  create(tenantId: string, input: { name: string; description?: string }) { return prisma.expenseCategory.create({ data: { tenantId, ...input } }); }
  list(tenantId: string) { return prisma.expenseCategory.findMany({ where: { tenantId, deletedAt: null }, orderBy: { createdAt: "desc" } }); }
  findById(tenantId: string, id: string) { return prisma.expenseCategory.findFirst({ where: { tenantId, id, deletedAt: null } }); }
  update(tenantId: string, id: string, updates: Partial<{ name: string; description: string | null; status: "ACTIVE" | "INACTIVE" }>) { return prisma.expenseCategory.updateMany({ where: { tenantId, id, deletedAt: null }, data: updates }); }
  softDelete(tenantId: string, id: string) { return prisma.expenseCategory.updateMany({ where: { tenantId, id, deletedAt: null }, data: { deletedAt: new Date(), status: "INACTIVE" } }); }
}
