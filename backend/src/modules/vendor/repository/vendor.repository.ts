import { prisma } from "../../../core/prisma/client";

export class VendorRepository {
  create(tenantId: string, input: { name: string; mobile?: string; gstin?: string; address?: string }) { return prisma.vendor.create({ data: { tenantId, ...input } }); }
  list(tenantId: string) { return prisma.vendor.findMany({ where: { tenantId, deletedAt: null }, orderBy: { createdAt: "desc" } }); }
  findById(tenantId: string, id: string) { return prisma.vendor.findFirst({ where: { tenantId, id, deletedAt: null } }); }
  update(tenantId: string, id: string, updates: Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; status: "ACTIVE" | "INACTIVE" }>) { return prisma.vendor.updateMany({ where: { tenantId, id, deletedAt: null }, data: updates }); }
  softDelete(tenantId: string, id: string) { return prisma.vendor.updateMany({ where: { tenantId, id, deletedAt: null }, data: { deletedAt: new Date(), status: "INACTIVE" } }); }
}
