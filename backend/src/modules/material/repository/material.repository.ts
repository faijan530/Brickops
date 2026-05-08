import { prisma } from "../../../core/prisma/client";

export class MaterialRepository {
  create(tenantId: string, input: { name: string; unitId: string; description?: string }) { return prisma.materialType.create({ data: { tenantId, ...input } }); }
  list(tenantId: string) {
    return prisma.materialType.findMany({ where: { tenantId, deletedAt: null }, include: { unit: true }, orderBy: { createdAt: "desc" } });
  }
  findById(tenantId: string, id: string) { return prisma.materialType.findFirst({ where: { tenantId, id, deletedAt: null } }); }
  unitBelongsToTenant(tenantId: string, unitId: string) { return prisma.unit.findFirst({ where: { tenantId, id: unitId, deletedAt: null } }); }
  update(tenantId: string, id: string, updates: Partial<{ name: string; unitId: string; description: string | null; status: "ACTIVE" | "INACTIVE" }>) { return prisma.materialType.updateMany({ where: { tenantId, id, deletedAt: null }, data: updates }); }
  softDelete(tenantId: string, id: string) { return prisma.materialType.updateMany({ where: { tenantId, id, deletedAt: null }, data: { deletedAt: new Date(), status: "INACTIVE" } }); }
}
