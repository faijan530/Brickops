import { endOfDay, startOfDay } from "date-fns";
import { prisma } from "../../../core/prisma/client";

export class DashboardRepository {
  private plantFilter(input: { plantId?: string; plantIds?: string[] }) {
    if (input.plantId) return { plantId: input.plantId };
    if (input.plantIds && input.plantIds.length > 0) return { plantId: { in: input.plantIds } };
    return {};
  }

  async getSummary(input: { tenantId: string; plantId?: string; plantIds?: string[] }) {
    const now = new Date();
    const from = startOfDay(now);
    const to = endOfDay(now);
    const plantFilter = this.plantFilter(input);
    const [productionToday, salesToday, customerOutstanding, vendorPayable, expenseToday, lowStockCount, openAlertsCount] =
      await Promise.all([
        prisma.production.aggregate({
          where: { tenantId: input.tenantId, ...plantFilter, productionDate: { gte: from, lte: to } },
          _sum: { quantityProduced: true },
          _count: { _all: true }
        }),
        prisma.sale.aggregate({
          where: { tenantId: input.tenantId, ...plantFilter, salesStatus: "COMPLETED", salesDate: { gte: from, lte: to } },
          _sum: { totalAmount: true, dueAmount: true },
          _count: { _all: true }
        }),
        prisma.customerAccountSummary.aggregate({ where: { tenantId: input.tenantId }, _sum: { currentOutstanding: true } }),
        prisma.vendorAccountSummary.aggregate({ where: { tenantId: input.tenantId }, _sum: { currentOutstanding: true } }),
        prisma.expense.aggregate({
          where: { tenantId: input.tenantId, ...plantFilter, status: "ACTIVE", expenseDate: { gte: from, lte: to } },
          _sum: { amount: true },
          _count: { _all: true }
        }),
        prisma.materialStock.count({
          where: { tenantId: input.tenantId, ...plantFilter, currentQuantity: { lt: prisma.materialStock.fields.lowStockThreshold } }
        }),
        prisma.alert.count({ where: { tenantId: input.tenantId, ...plantFilter, isResolved: false } })
      ]);

    return {
      todayProduction: { quantity: Number(productionToday._sum.quantityProduced ?? 0), count: productionToday._count._all },
      todaySales: {
        amount: Number(salesToday._sum.totalAmount ?? 0),
        count: salesToday._count._all,
        dueAmount: Number(salesToday._sum.dueAmount ?? 0)
      },
      customerOutstanding: Number(customerOutstanding._sum.currentOutstanding ?? 0),
      vendorPayable: Number(vendorPayable._sum.currentOutstanding ?? 0),
      expenseSummary: { todayAmount: Number(expenseToday._sum.amount ?? 0), todayCount: expenseToday._count._all },
      lowStockAlerts: lowStockCount,
      openAlerts: openAlertsCount,
      generatedAt: new Date().toISOString()
    };
  }
}

