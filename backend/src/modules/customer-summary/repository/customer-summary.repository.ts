import { prisma } from "../../../core/prisma/client";
import { Prisma } from "@prisma/client";
import { computeOutstandingFromTotals, isOutstandingConsistent } from "../service/reconciliation";

export class CustomerSummaryRepository {
  getByCustomer(tenantId: string, customerId: string) {
    return prisma.customerAccountSummary.findFirst({ where: { tenantId, customerId } });
  }

  async listOutstanding(
    tenantId: string,
    page = 1,
    pageSize = 20,
    filters?: {
      search?: string;
      state?: string;
      district?: string;
      minOutstanding?: number;
      maxOutstanding?: number;
      overdueOnly?: boolean;
      overdueDays?: number;
      dateFrom?: Date;
      dateTo?: Date;
    }
  ) {
    const now = new Date();
    const overdueDays = filters?.overdueDays ?? 30;
    const overdueCutoff = new Date(now.getTime() - overdueDays * 24 * 60 * 60 * 1000);
    const search = filters?.search?.trim();

    const customerClauses: Prisma.CustomerWhereInput[] = [];
    if (filters?.state) customerClauses.push({ state: { equals: filters.state, mode: "insensitive" } });
    if (filters?.district) customerClauses.push({ district: { equals: filters.district, mode: "insensitive" } });
    if (search) {
      customerClauses.push({
        OR: [{ name: { contains: search, mode: "insensitive" } }, { mobile: { contains: search, mode: "insensitive" } }, { gstin: { contains: search, mode: "insensitive" } }]
      });
    }

    const where: Prisma.CustomerAccountSummaryWhereInput = {
      tenantId,
      currentOutstanding: {
        gt: 0,
        ...(typeof filters?.minOutstanding === "number" ? { gte: filters.minOutstanding } : {}),
        ...(typeof filters?.maxOutstanding === "number" ? { lte: filters.maxOutstanding } : {})
      },
      ...(customerClauses.length ? { customer: { is: { AND: customerClauses } } } : {}),
      ...(filters?.dateFrom || filters?.dateTo
        ? {
            updatedAt: {
              ...(filters?.dateFrom ? { gte: filters.dateFrom } : {}),
              ...(filters?.dateTo ? { lte: filters.dateTo } : {})
            }
          }
        : {}),
      ...(filters?.overdueOnly ? { lastSaleDate: { lt: overdueCutoff } } : {})
    };

    const [rows, total] = await Promise.all([
      prisma.customerAccountSummary.findMany({
        where,
        include: { customer: true },
        orderBy: [{ currentOutstanding: "desc" }, { updatedAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.customerAccountSummary.count({ where })
    ]);

    return { rows, total, page, pageSize };
  }

  async getDashboard(tenantId: string) {
    const overdue30DaysCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const overdue60DaysCutoff = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    const overdue90DaysCutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    const [totals, outstandingRows, latestPayments, topOutstandingCustomers, overdueCustomers, agingRows] = await Promise.all([
      prisma.customerAccountSummary.aggregate({ where: { tenantId }, _sum: { totalSales: true, totalReceived: true, currentOutstanding: true } }),
      prisma.customerAccountSummary.count({ where: { tenantId, currentOutstanding: { gt: 0 } } }),
      prisma.customerPayment.findMany({
        where: { tenantId },
        orderBy: { paymentDate: "desc" },
        take: 5,
        include: { customer: true }
      }),
      prisma.customerAccountSummary.findMany({
        where: { tenantId, currentOutstanding: { gt: 0 } },
        include: { customer: true },
        orderBy: [{ currentOutstanding: "desc" }, { updatedAt: "desc" }],
        take: 5
      }),
      prisma.customerAccountSummary.count({
        where: { tenantId, currentOutstanding: { gt: 0 }, lastSaleDate: { lt: overdue30DaysCutoff } }
      }),
      prisma.customerAccountSummary.findMany({
        where: { tenantId, currentOutstanding: { gt: 0 } },
        select: { currentOutstanding: true, lastSaleDate: true }
      })
    ]);

    let bucket0to30 = 0;
    let bucket31to60 = 0;
    let bucket61to90 = 0;
    let bucket90Plus = 0;
    for (const row of agingRows) {
      if (!row.lastSaleDate) {
        bucket90Plus += Number(row.currentOutstanding);
        continue;
      }
      if (row.lastSaleDate >= overdue30DaysCutoff) bucket0to30 += Number(row.currentOutstanding);
      else if (row.lastSaleDate >= overdue60DaysCutoff) bucket31to60 += Number(row.currentOutstanding);
      else if (row.lastSaleDate >= overdue90DaysCutoff) bucket61to90 += Number(row.currentOutstanding);
      else bucket90Plus += Number(row.currentOutstanding);
    }

    return {
      totalSales: totals._sum.totalSales ?? 0,
      totalReceived: totals._sum.totalReceived ?? 0,
      totalOutstanding: totals._sum.currentOutstanding ?? 0,
      outstandingCustomers: outstandingRows,
      overdueCustomers,
      latestPayments,
      recentSettlements: latestPayments,
      topOutstandingCustomers,
      agingBuckets: {
        bucket0to30,
        bucket31to60,
        bucket61to90,
        bucket90Plus
      }
    };
  }

  async reconcile(tenantId: string, customerId: string) {
    const [summary, ledgerAgg] = await Promise.all([
      prisma.customerAccountSummary.findFirst({ where: { tenantId, customerId } }),
      prisma.customerLedger.aggregate({
        where: { tenantId, customerId },
        _sum: { debit: true, credit: true }
      })
    ]);

    const ledgerTotalSales = ledgerAgg._sum.debit ?? 0;
    const ledgerTotalReceived = ledgerAgg._sum.credit ?? 0;
    const ledgerOutstanding = computeOutstandingFromTotals({ totalSales: ledgerTotalSales, totalReceived: ledgerTotalReceived });

    return {
      summary,
      ledger: {
        totalSales: ledgerTotalSales,
        totalReceived: ledgerTotalReceived,
        currentOutstanding: ledgerOutstanding
      },
      integrity: summary
        ? {
            expectedOutstandingFromSummaryTotals: computeOutstandingFromTotals({
              totalSales: summary.totalSales,
              totalReceived: summary.totalReceived
            }),
            summaryOutstandingConsistent: isOutstandingConsistent({
              totalSales: summary.totalSales,
              totalReceived: summary.totalReceived,
              currentOutstanding: summary.currentOutstanding
            })
          }
        : null,
      isConsistent: summary
        ? Number(summary.totalSales) === Number(ledgerTotalSales) &&
          Number(summary.totalReceived) === Number(ledgerTotalReceived) &&
          Number(summary.currentOutstanding) === Number(ledgerOutstanding)
        : false
    };
  }
}
