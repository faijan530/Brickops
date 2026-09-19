import { prisma } from "../../../core/prisma/client";
import { Prisma, SalesStatus } from "@prisma/client";
import { computeOutstandingFromTotals, isOutstandingConsistent } from "../service/reconciliation";

type ReceivableFilters = {
  search?: string;
  state?: string;
  district?: string;
  minOutstanding?: number;
  maxOutstanding?: number;
  overdueOnly?: boolean;
  overdueDays?: number;
  salesDateFrom?: Date;
  salesDateTo?: Date;
  paymentStatus?: "DUE" | "PAID";
  customerIds?: string[];
};

type CustomerReceivableRow = {
  customerId: string;
  customerName: string;
  customerMobile: string;
  district: string;
  state: string;
  customerCreatedAt: Date;
  totalBilling: number;
  totalReceived: number;
  totalOutstanding: number;
  availableAdvance: number;
  lastSaleDate: Date | null;
  status: "DUE" | "PAID";
};

export class CustomerSummaryRepository {
  getByCustomer(tenantId: string, customerId: string) {
    return prisma.customerAccountSummary.findFirst({ where: { tenantId, customerId } });
  }

  async listOutstanding(
    tenantId: string,
    page = 1,
    pageSize = 20,
    filters?: ReceivableFilters
  ) {
    const dataset = await this.buildReceivablesDataset(tenantId, filters);
    return {
      rows: dataset.rows.slice((page - 1) * pageSize, page * pageSize),
      total: dataset.rows.length,
      page,
      pageSize,
      summary: dataset.summary
    };
  }

  async listOutstandingForPdf(tenantId: string, filters?: ReceivableFilters) {
    return this.buildReceivablesDataset(tenantId, filters);
  }

  private async buildReceivablesDataset(tenantId: string, filters?: ReceivableFilters) {
    const now = new Date();
    const overdueDays = filters?.overdueDays ?? 30;
    const overdueCutoff = new Date(now.getTime() - overdueDays * 24 * 60 * 60 * 1000);
    const search = filters?.search?.trim();
    const [customers, summaries] = await Promise.all([
      prisma.customer.findMany({
        where: {
          tenantId,
          deletedAt: null,
          status: "ACTIVE",
          ...(filters?.customerIds ? { id: { in: filters.customerIds } } : {}),
          ...(search
            ? {
                OR: [
                  { name: { contains: search, mode: "insensitive" } },
                  { mobile: { contains: search, mode: "insensitive" } },
                  { gstin: { contains: search, mode: "insensitive" } },
                  { district: { contains: search, mode: "insensitive" } }
                ]
              }
            : {})
        },
        select: {
          id: true,
          name: true,
          mobile: true,
          district: true,
          state: true,
          createdAt: true
        },
        orderBy: { createdAt: "desc" }
      }),
      prisma.customerAccountSummary.findMany({
        where: {
          tenantId,
          ...(filters?.customerIds ? { customerId: { in: filters.customerIds } } : {})
        },
        select: {
          customerId: true,
          totalSales: true,
          totalReceived: true,
          currentOutstanding: true,
          availableAdvance: true,
          lastSaleDate: true,
          updatedAt: true
        }
      })
    ]);

    const summaryMap = new Map(summaries.map((row) => [row.customerId, row]));
    const dateRangeRequested = Boolean(filters?.salesDateFrom || filters?.salesDateTo);
    let rows: CustomerReceivableRow[] = [];

    if (dateRangeRequested) {
      const sales = await prisma.sale.findMany({
        where: {
          tenantId,
          salesStatus: SalesStatus.COMPLETED,
          ...(filters?.customerIds ? { customerId: { in: filters.customerIds } } : {}),
          ...(filters?.salesDateFrom || filters?.salesDateTo
            ? {
                salesDate: {
                  ...(filters?.salesDateFrom ? { gte: filters.salesDateFrom } : {}),
                  ...(filters?.salesDateTo ? { lte: filters.salesDateTo } : {})
                }
              }
            : {}),
          ...(search
            ? {
                customer: {
                  OR: [
                    { name: { contains: search, mode: "insensitive" } },
                    { mobile: { contains: search, mode: "insensitive" } },
                    { gstin: { contains: search, mode: "insensitive" } }
                  ]
                }
              }
            : {})
        },
        select: {
          customerId: true,
          salesDate: true,
          totalAmount: true,
          paidAmount: true,
          dueAmount: true,
          customer: {
            select: {
              id: true,
              name: true,
              mobile: true,
              district: true,
              state: true,
              createdAt: true
            }
          }
        }
      });

      const grouped = new Map<string, CustomerReceivableRow>();
      for (const sale of sales) {
        const existing = grouped.get(sale.customerId);
        const summary = summaryMap.get(sale.customerId);
        if (!existing) {
          grouped.set(sale.customerId, {
            customerId: sale.customer.id,
            customerName: sale.customer.name,
            customerMobile: sale.customer.mobile ?? "-",
            district: sale.customer.district ?? "-",
            state: sale.customer.state ?? "-",
            customerCreatedAt: sale.customer.createdAt,
            totalBilling: Number(sale.totalAmount ?? 0),
            totalReceived: Number(sale.paidAmount ?? 0),
            totalOutstanding: Number(sale.dueAmount ?? 0),
            availableAdvance: Number(summary?.availableAdvance ?? 0),
            lastSaleDate: sale.salesDate,
            status: Number(sale.dueAmount ?? 0) > 0 ? "DUE" : "PAID"
          });
          continue;
        }

        existing.totalBilling += Number(sale.totalAmount ?? 0);
        existing.totalReceived += Number(sale.paidAmount ?? 0);
        existing.totalOutstanding += Number(sale.dueAmount ?? 0);
        existing.availableAdvance = Number(summary?.availableAdvance ?? existing.availableAdvance);
        if (!existing.lastSaleDate || sale.salesDate > existing.lastSaleDate) existing.lastSaleDate = sale.salesDate;
        existing.status = existing.totalOutstanding > 0 ? "DUE" : "PAID";
      }

      rows = [...grouped.values()];
    } else {
      rows = customers.map((customer) => {
        const summary = summaryMap.get(customer.id);
        return {
          customerId: customer.id,
          customerName: customer.name,
          customerMobile: customer.mobile ?? "-",
          district: customer.district ?? "-",
          state: customer.state ?? "-",
          customerCreatedAt: customer.createdAt,
          totalBilling: Number(summary?.totalSales ?? 0),
          totalReceived: Number(summary?.totalReceived ?? 0),
          totalOutstanding: Number(summary?.currentOutstanding ?? 0),
          availableAdvance: Number(summary?.availableAdvance ?? 0),
          lastSaleDate: summary?.lastSaleDate ?? null,
          status: Number(summary?.currentOutstanding ?? 0) > 0 ? "DUE" : "PAID"
        };
      });
    }

    rows = rows.filter((row) => {
      if (filters?.state && row.state.toLowerCase() !== filters.state.toLowerCase()) return false;
      if (filters?.district && row.district.toLowerCase() !== filters.district.toLowerCase()) return false;
      if (typeof filters?.minOutstanding === "number" && row.totalOutstanding < filters.minOutstanding) return false;
      if (typeof filters?.maxOutstanding === "number" && row.totalOutstanding > filters.maxOutstanding) return false;
      if (!dateRangeRequested && filters?.overdueOnly && (!row.lastSaleDate || row.lastSaleDate >= overdueCutoff)) return false;
      if (filters?.paymentStatus === "DUE" && row.totalOutstanding <= 0) return false;
      if (filters?.paymentStatus === "PAID" && row.totalOutstanding > 0) return false;
      return true;
    });

    rows = rows.sort((a, b) => {
      if (filters?.paymentStatus === "DUE" && b.totalOutstanding !== a.totalOutstanding) return b.totalOutstanding - a.totalOutstanding;
      if (b.totalOutstanding !== a.totalOutstanding) return b.totalOutstanding - a.totalOutstanding;
      const saleDiff = (b.lastSaleDate?.getTime() ?? 0) - (a.lastSaleDate?.getTime() ?? 0);
      if (saleDiff !== 0) return saleDiff;
      const createdAtDiff = b.customerCreatedAt.getTime() - a.customerCreatedAt.getTime();
      if (createdAtDiff !== 0) return createdAtDiff;
      return a.customerName.localeCompare(b.customerName);
    });

    return {
      rows,
      summary: {
        totalCustomers: rows.length,
        totalBilling: rows.reduce((sum, row) => sum + row.totalBilling, 0),
        totalOutstanding: rows.reduce((sum, row) => sum + row.totalOutstanding, 0),
        totalReceived: rows.reduce((sum, row) => sum + row.totalBilling - row.totalOutstanding, 0)
      }
    };
  }

  async getDashboard(tenantId: string, customerIds?: string[]) {
    const customerScope = customerIds ? { customerId: { in: customerIds } } : {};
    const overdue30DaysCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const overdue60DaysCutoff = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    const overdue90DaysCutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    const [totals, outstandingRows, latestPayments, topOutstandingCustomers, overdueCustomers, agingRows] = await Promise.all([
      prisma.customerAccountSummary.aggregate({ where: { tenantId, ...customerScope }, _sum: { totalSales: true, totalReceived: true, currentOutstanding: true, availableAdvance: true } }),
      prisma.customerAccountSummary.count({ where: { tenantId, ...customerScope, currentOutstanding: { gt: 0 } } }),
      prisma.customerPayment.findMany({
        where: { tenantId, status: "ACTIVE", ...customerScope },
        orderBy: { paymentDate: "desc" },
        take: 5,
        include: { customer: true }
      }),
      prisma.customerAccountSummary.findMany({
        where: { tenantId, ...customerScope, currentOutstanding: { gt: 0 } },
        include: { customer: true },
        orderBy: [{ currentOutstanding: "desc" }, { updatedAt: "desc" }],
        take: 5
      }),
      prisma.customerAccountSummary.count({
        where: { tenantId, ...customerScope, currentOutstanding: { gt: 0 }, lastSaleDate: { lt: overdue30DaysCutoff } }
      }),
      prisma.customerAccountSummary.findMany({
        where: { tenantId, ...customerScope, currentOutstanding: { gt: 0 } },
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
      totalAdvance: totals._sum.availableAdvance ?? 0,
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
              currentOutstanding: summary.currentOutstanding,
              availableAdvance: summary.availableAdvance
            })
          }
        : null,
      isConsistent: summary
        ? Number(summary.totalSales) === Number(ledgerTotalSales) &&
          Number(summary.totalReceived) === Number(ledgerTotalReceived) &&
          Number(summary.currentOutstanding) - Number(summary.availableAdvance) === Number(ledgerOutstanding)
        : false
    };
  }
}
