import { prisma } from "../../../core/prisma/client";

export class UnitRepository {
  create(tenantId: string, input: { name: string; code: string }) { return prisma.unit.create({ data: { tenantId, ...input } }); }
  list(tenantId: string) { return prisma.unit.findMany({ where: { tenantId, deletedAt: null }, orderBy: { createdAt: "desc" } }); }
  findById(tenantId: string, id: string) { return prisma.unit.findFirst({ where: { tenantId, id, deletedAt: null } }); }
  findUsageCount(unitId: string) { return prisma.materialType.count({ where: { unitId, deletedAt: null } }); }
  update(tenantId: string, id: string, updates: Partial<{ name: string; code: string; status: "ACTIVE" | "INACTIVE" }>) { return prisma.unit.updateMany({ where: { tenantId, id, deletedAt: null }, data: updates }); }
  softDelete(tenantId: string, id: string) { return prisma.unit.updateMany({ where: { tenantId, id, deletedAt: null }, data: { deletedAt: new Date(), status: "INACTIVE" } }); }
}
