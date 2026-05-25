import { prisma } from "../../../core/prisma/client";

function startOfUtcDay(input: Date) {
  return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
}

function endOfUtcDay(input: Date) {
  return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate(), 23, 59, 59, 999));
}

function startOfUtcMonth(input: Date) {
  return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), 1));
}

export class ExpenseDashboardRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  async getSummary(input: { tenantId: string; plantIds?: string[]; plantId?: string; dateFrom?: string; dateTo?: string }) {
    const now = new Date();
    const todayFrom = startOfUtcDay(now);
    const todayTo = endOfUtcDay(now);
    const monthFrom = startOfUtcMonth(now);
    const plantFilter = input.plantId ? { plantId: input.plantId } : input.plantIds ? { plantId: { in: input.plantIds } } : {};
    const rangeDateFilter =
      input.dateFrom || input.dateTo
        ? {
            summaryDate: {
              ...(input.dateFrom ? { gte: startOfUtcDay(new Date(input.dateFrom)) } : {}),
              ...(input.dateTo ? { lte: startOfUtcDay(new Date(input.dateTo)) } : {})
            }
          }
        : {};

    const [todayExpenseAgg, monthlyExpenseAgg, categoryBreakdownRows, plantBreakdownRows, topCategoryRow, recentExpenses] = await Promise.all([
      prisma.expense.aggregate({
        where: { tenantId: input.tenantId, status: "ACTIVE", ...plantFilter, expenseDate: { gte: todayFrom, lte: todayTo } },
        _sum: { amount: true },
        _count: { _all: true }
      }),
      prisma.expense.aggregate({
        where: { tenantId: input.tenantId, status: "ACTIVE", ...plantFilter, expenseDate: { gte: monthFrom, lte: todayTo } },
        _sum: { amount: true },
        _count: { _all: true }
      }),
      prisma.expenseDailySummary.findMany({
        where: { tenantId: input.tenantId, ...plantFilter, ...rangeDateFilter },
        include: { category: { select: { id: true, name: true } } },
        orderBy: [{ summaryDate: "desc" }, { category: { name: "asc" } }]
      }),
      prisma.expenseDailySummary.findMany({
        where: { tenantId: input.tenantId, ...plantFilter, ...rangeDateFilter },
        include: { plant: { select: { id: true, name: true } } },
        orderBy: [{ summaryDate: "desc" }, { plant: { name: "asc" } }]
      }),
      prisma.expenseDailySummary.groupBy({
        by: ["categoryId"],
        where: { tenantId: input.tenantId, ...plantFilter, summaryDate: { gte: monthFrom, lte: todayTo } },
        _sum: { totalAmount: true },
        orderBy: { _sum: { totalAmount: "desc" } },
        take: 1
      }),
      prisma.expense.findMany({
        where: { tenantId: input.tenantId, ...plantFilter },
        include: {
          plant: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } }
        },
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
        take: 10
      })
    ]);

    const categoryMap = new Map<string, { categoryId: string; categoryName: string; amount: number; expenseCount: number }>();
    for (const row of categoryBreakdownRows) {
      const key = row.categoryId;
      const existing = categoryMap.get(key) ?? { categoryId: row.categoryId, categoryName: row.category.name, amount: 0, expenseCount: 0 };
      existing.amount += Number(row.totalAmount);
      existing.expenseCount += row.expenseCount;
      categoryMap.set(key, existing);
    }

    const plantMap = new Map<string, { plantId: string; plantName: string; amount: number; expenseCount: number }>();
    for (const row of plantBreakdownRows) {
      const key = row.plantId;
      const existing = plantMap.get(key) ?? { plantId: row.plantId, plantName: row.plant.name, amount: 0, expenseCount: 0 };
      existing.amount += Number(row.totalAmount);
      existing.expenseCount += row.expenseCount;
      plantMap.set(key, existing);
    }

    const monthlyTopCategory = topCategoryRow[0]
      ? await prisma.expenseCategory.findFirst({ where: { tenantId: input.tenantId, id: topCategoryRow[0].categoryId }, select: { id: true, name: true } })
      : null;

    return {
      todayExpense: Number(todayExpenseAgg._sum.amount ?? 0),
      todayExpenseCount: todayExpenseAgg._count._all,
      monthlyExpense: Number(monthlyExpenseAgg._sum.amount ?? 0),
      monthlyExpenseCount: monthlyExpenseAgg._count._all,
      topCategory: monthlyTopCategory
        ? {
            categoryId: monthlyTopCategory.id,
            categoryName: monthlyTopCategory.name,
            amount: Number(topCategoryRow[0]?._sum.totalAmount ?? 0)
          }
        : null,
      categoryBreakdown: [...categoryMap.values()].sort((a, b) => b.amount - a.amount),
      plantBreakdown: [...plantMap.values()].sort((a, b) => b.amount - a.amount),
      recentExpenses
    };
  }
}
