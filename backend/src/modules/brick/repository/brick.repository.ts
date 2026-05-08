import { prisma } from "../../../core/prisma/client";

export class BrickRepository {
  create(tenantId: string, input: { name: string; sizeLabel: string; description?: string }) {
    return prisma.brickSize.create({ data: { tenantId, ...input } });
  }

  list(tenantId: string) {
    return prisma.brickSize.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: { createdAt: "desc" }
    });
  }

  findById(tenantId: string, id: string) {
    return prisma.brickSize.findFirst({ where: { tenantId, id, deletedAt: null } });
  }

  update(tenantId: string, id: string, updates: Partial<{ name: string; sizeLabel: string; description: string | null; status: "ACTIVE" | "INACTIVE" }>) {
    return prisma.brickSize.updateMany({ where: { tenantId, id, deletedAt: null }, data: updates });
  }

  softDelete(tenantId: string, id: string) {
    return prisma.brickSize.updateMany({
      where: { tenantId, id, deletedAt: null },
      data: { deletedAt: new Date(), status: "INACTIVE" }
    });
  }
}
