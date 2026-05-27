import { prisma } from "../../../core/prisma/client";

export class AlertsRepository {
  private plantFilter(input: { plantId?: string; plantIds?: string[] }) {
    if (input.plantId) return { plantId: input.plantId };
    if (input.plantIds && input.plantIds.length > 0) return { plantId: { in: input.plantIds } };
    return {};
  }

  list(input: { tenantId: string; plantId?: string; plantIds?: string[]; unresolvedOnly?: boolean; page?: number; pageSize?: number }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 20;
    const where = {
      tenantId: input.tenantId,
      ...this.plantFilter(input),
      ...(input.unresolvedOnly ? { isResolved: false } : {})
    };
    return prisma.alert.findMany({
      where,
      include: { plant: { select: { id: true, name: true } } },
      orderBy: [{ isResolved: "asc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize
    });
  }

  count(input: { tenantId: string; plantId?: string; plantIds?: string[]; unresolvedOnly?: boolean }) {
    return prisma.alert.count({
      where: {
        tenantId: input.tenantId,
        ...this.plantFilter(input),
        ...(input.unresolvedOnly ? { isResolved: false } : {})
      }
    });
  }

  findById(tenantId: string, id: string) {
    return prisma.alert.findFirst({ where: { tenantId, id } });
  }

  resolve(id: string, userId: string) {
    return prisma.alert.update({
      where: { id },
      data: { isResolved: true, resolvedAt: new Date(), resolvedBy: userId }
    });
  }
}

