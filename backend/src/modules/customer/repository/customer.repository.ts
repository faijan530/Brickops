import { prisma } from "../../../core/prisma/client";

export class CustomerRepository {
  create(tenantId: string, input: { name: string; mobile?: string; gstin?: string; address?: string; district?: string; state?: string }) { return prisma.customer.create({ data: { tenantId, ...input } }); }
  list(tenantId: string) { return prisma.customer.findMany({ where: { tenantId, deletedAt: null }, orderBy: { createdAt: "desc" } }); }
  findById(tenantId: string, id: string) { return prisma.customer.findFirst({ where: { tenantId, id, deletedAt: null } }); }
  update(tenantId: string, id: string, updates: Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; district: string | null; state: string | null; status: "ACTIVE" | "INACTIVE" }>) { return prisma.customer.updateMany({ where: { tenantId, id, deletedAt: null }, data: updates }); }
  softDelete(tenantId: string, id: string) { return prisma.customer.updateMany({ where: { tenantId, id, deletedAt: null }, data: { deletedAt: new Date(), status: "INACTIVE" } }); }
}
