import { prisma } from "../../../core/prisma/client";
import { Prisma } from "@prisma/client";

export class CustomerRepository {
  create(tenantId: string, input: { name: string; mobile?: string; gstin?: string; address?: string; district?: string; state?: string; deliveryNotes?: string; transportNotes?: string; creditLimit?: Prisma.Decimal; notes?: string }) { return prisma.customer.create({ data: { tenantId, ...input } }); }
  list(tenantId: string, filters: { search?: string; status?: "ACTIVE" | "INACTIVE" | "ALL" }, page = 1, pageSize = 50) {
    const where: Prisma.CustomerWhereInput = {
      tenantId,
      deletedAt: null,
      ...(filters.status && filters.status !== "ALL" ? { status: filters.status } : {}),
      ...(filters.search
        ? {
            OR: [
              { name: { contains: filters.search, mode: "insensitive" } },
              { mobile: { contains: filters.search, mode: "insensitive" } },
              { gstin: { contains: filters.search, mode: "insensitive" } },
              { district: { contains: filters.search, mode: "insensitive" } }
            ]
          }
        : {})
    };

    return prisma.customer.findMany({ where, include: { accountSummary: true }, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize });
  }
  findById(tenantId: string, id: string) { return prisma.customer.findFirst({ where: { tenantId, id, deletedAt: null }, include: { accountSummary: true } }); }
  update(tenantId: string, id: string, updates: Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; district: string | null; state: string | null; deliveryNotes: string | null; transportNotes: string | null; creditLimit: Prisma.Decimal | null; notes: string | null; status: "ACTIVE" | "INACTIVE" }>) { return prisma.customer.updateMany({ where: { tenantId, id, deletedAt: null }, data: updates }); }
  softDelete(tenantId: string, id: string) { return prisma.customer.updateMany({ where: { tenantId, id, deletedAt: null }, data: { status: "INACTIVE" } }); }
}
