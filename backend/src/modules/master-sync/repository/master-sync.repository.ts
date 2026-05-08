import { prisma } from "../../../core/prisma/client";

export class MasterSyncRepository {
  async getSnapshot(tenantId: string) {
    const [bricks, units, materials, expenseCategories, customers, vendors] = await Promise.all([
      prisma.brickSize.findMany({ where: { tenantId, deletedAt: null, status: "ACTIVE" }, orderBy: { updatedAt: "desc" } }),
      prisma.unit.findMany({ where: { tenantId, deletedAt: null, status: "ACTIVE" }, orderBy: { updatedAt: "desc" } }),
      prisma.materialType.findMany({ where: { tenantId, deletedAt: null, status: "ACTIVE" }, include: { unit: true }, orderBy: { updatedAt: "desc" } }),
      prisma.expenseCategory.findMany({ where: { tenantId, deletedAt: null, status: "ACTIVE" }, orderBy: { updatedAt: "desc" } }),
      prisma.customer.findMany({ where: { tenantId, deletedAt: null, status: "ACTIVE" }, orderBy: { updatedAt: "desc" } }),
      prisma.vendor.findMany({ where: { tenantId, deletedAt: null, status: "ACTIVE" }, orderBy: { updatedAt: "desc" } })
    ]);

    return { bricks, units, materials, expenseCategories, customers, vendors };
  }

  async getVersion(tenantId: string) {
    const [b, u, m, e, c, v] = await Promise.all([
      prisma.brickSize.aggregate({ where: { tenantId }, _max: { updatedAt: true } }),
      prisma.unit.aggregate({ where: { tenantId }, _max: { updatedAt: true } }),
      prisma.materialType.aggregate({ where: { tenantId }, _max: { updatedAt: true } }),
      prisma.expenseCategory.aggregate({ where: { tenantId }, _max: { updatedAt: true } }),
      prisma.customer.aggregate({ where: { tenantId }, _max: { updatedAt: true } }),
      prisma.vendor.aggregate({ where: { tenantId }, _max: { updatedAt: true } })
    ]);

    const timestamps = [b._max.updatedAt, u._max.updatedAt, m._max.updatedAt, e._max.updatedAt, c._max.updatedAt, v._max.updatedAt].filter(Boolean) as Date[];
    const latest = timestamps.length ? new Date(Math.max(...timestamps.map((d) => d.getTime()))) : new Date(0);

    return { version: latest.toISOString(), generatedAt: new Date().toISOString() };
  }
}
