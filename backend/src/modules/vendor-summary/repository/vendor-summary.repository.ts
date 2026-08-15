import { prisma } from "../../../core/prisma/client";

export class VendorSummaryRepository {
  getByVendor(tenantId: string, vendorId: string) {
    return prisma.vendorAccountSummary.findFirst({ where: { tenantId, vendorId } });
  }

  listOutstanding(tenantId: string, page = 1, pageSize = 20) {
    return prisma.vendorAccountSummary.findMany({
      where: { tenantId, currentOutstanding: { gt: 0 } },
      include: { vendor: true },
      orderBy: [{ currentOutstanding: "desc" }, { updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize
    });
  }

  async getDashboard(tenantId: string) {
    const [totals, outstandingRows, latestPayments] = await Promise.all([
      prisma.vendorAccountSummary.aggregate({ where: { tenantId }, _sum: { totalPurchase: true, totalPaid: true, currentOutstanding: true, availableAdvance: true } }),
      prisma.vendorAccountSummary.count({ where: { tenantId, currentOutstanding: { gt: 0 } } }),
      prisma.vendorPayment.findMany({
        where: { tenantId },
        orderBy: { paymentDate: "desc" },
        take: 5,
        include: { vendor: true }
      })
    ]);

    return {
      totalPurchase: totals._sum.totalPurchase ?? 0,
      totalPaid: totals._sum.totalPaid ?? 0,
      totalOutstanding: totals._sum.currentOutstanding ?? 0,
      totalAdvance: totals._sum.availableAdvance ?? 0,
      availableAdvance: totals._sum.availableAdvance ?? 0,
      outstandingVendors: outstandingRows,
      latestPayments
    };
  }
}
