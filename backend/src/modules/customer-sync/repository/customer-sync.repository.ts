import { prisma } from "../../../core/prisma/client";

export class CustomerSyncRepository {
  async getSnapshot(tenantId: string) {
    const [customers, summaries, recentPayments] = await Promise.all([
      prisma.customer.findMany({
        where: { tenantId, deletedAt: null },
        select: {
          id: true,
          name: true,
          mobile: true,
          gstin: true,
          district: true,
          status: true
        },
        orderBy: { updatedAt: "desc" },
        take: 300
      }),
      prisma.customerAccountSummary.findMany({
        where: { tenantId },
        select: { customerId: true, currentOutstanding: true, lastPaymentDate: true, lastSaleDate: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 300
      }),
      prisma.customerPayment.findMany({
        where: { tenantId, status: "ACTIVE" },
        select: { id: true, customerId: true, amount: true, paymentMethod: true, paymentDate: true, notes: true, createdAt: true, status: true },
        orderBy: { paymentDate: "desc" },
        take: 80
      })
    ]);

    return {
      customers,
      summaries,
      recentPayments,
      generatedAt: new Date().toISOString()
    };
  }
}
