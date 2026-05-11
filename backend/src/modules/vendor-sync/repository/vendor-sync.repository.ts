import { prisma } from "../../../core/prisma/client";

export class VendorSyncRepository {
  async getSnapshot(tenantId: string) {
    const [vendors, summaries, recentPayments] = await Promise.all([
      prisma.vendor.findMany({ where: { tenantId, deletedAt: null, status: "ACTIVE" }, orderBy: { updatedAt: "desc" }, take: 500 }),
      prisma.vendorAccountSummary.findMany({ where: { tenantId }, orderBy: { updatedAt: "desc" }, take: 500 }),
      prisma.vendorPayment.findMany({ where: { tenantId }, orderBy: { paymentDate: "desc" }, take: 50 })
    ]);

    return { vendors, summaries, recentPayments, generatedAt: new Date().toISOString() };
  }
}
