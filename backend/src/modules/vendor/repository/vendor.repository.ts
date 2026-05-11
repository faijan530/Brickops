import { prisma } from "../../../core/prisma/client";

export class VendorRepository {
  create(tenantId: string, input: { name: string; mobile?: string; gstin?: string; address?: string; district?: string; state?: string; notes?: string }) { return prisma.vendor.create({ data: { tenantId, ...input } }); }
  list(tenantId: string, query?: { search?: string; status?: "ACTIVE" | "INACTIVE" | "ALL"; page?: number; pageSize?: number }) {
    const page = query?.page ?? 1;
    const pageSize = query?.pageSize ?? 20;
    const where = {
      tenantId,
      deletedAt: null as null,
      ...(query?.status && query.status !== "ALL" ? { status: query.status } : {}),
      ...(query?.search
        ? {
            OR: [
              { name: { contains: query.search, mode: "insensitive" as const } },
              { mobile: { contains: query.search, mode: "insensitive" as const } },
              { gstin: { contains: query.search, mode: "insensitive" as const } }
            ]
          }
        : {})
    };

    return prisma.vendor.findMany({
      where,
      include: {
        accountSummary: {
          select: {
            currentOutstanding: true
          }
        }
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize
    });
  }
  findById(tenantId: string, id: string) { return prisma.vendor.findFirst({ where: { tenantId, id, deletedAt: null } }); }
  update(tenantId: string, id: string, updates: Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; district: string | null; state: string | null; notes: string | null; status: "ACTIVE" | "INACTIVE" }>) { return prisma.vendor.updateMany({ where: { tenantId, id, deletedAt: null }, data: updates }); }
  softDelete(tenantId: string, id: string) { return prisma.vendor.updateMany({ where: { tenantId, id, deletedAt: null }, data: { deletedAt: new Date(), status: "INACTIVE" } }); }
}
