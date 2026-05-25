import { prisma } from "../../../core/prisma/client";

function normalizeDateInput(value?: string) {
  return value ? new Date(value) : undefined;
}

function bucketDate(date: Date, kind: "day" | "month") {
  if (kind === "day") return date.toISOString().slice(0, 10);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export class ExpenseReportRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  private async getSummaryRows(input: { tenantId: string; plantIds?: string[]; plantId?: string; categoryId?: string; dateFrom?: string; dateTo?: string }) {
    return prisma.expenseDailySummary.findMany({
      where: {
        tenantId: input.tenantId,
        ...(input.plantId ? { plantId: input.plantId } : {}),
        ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {}),
        ...(input.categoryId ? { categoryId: input.categoryId } : {}),
        ...(input.dateFrom || input.dateTo
          ? {
              summaryDate: {
                ...(input.dateFrom ? { gte: normalizeDateInput(input.dateFrom) } : {}),
                ...(input.dateTo ? { lte: normalizeDateInput(input.dateTo) } : {})
              }
            }
          : {})
      },
      include: {
        plant: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } }
      },
      orderBy: [{ summaryDate: "asc" }, { plant: { name: "asc" } }, { category: { name: "asc" } }]
    });
  }

  async daily(input: { tenantId: string; plantIds?: string[]; plantId?: string; categoryId?: string; dateFrom?: string; dateTo?: string }) {
    const rows = await this.getSummaryRows(input);
    const grouped = new Map<string, { date: string; totalAmount: number; expenseCount: number; categories: Record<string, number> }>();
    for (const row of rows) {
      const key = bucketDate(row.summaryDate, "day");
      const existing = grouped.get(key) ?? { date: key, totalAmount: 0, expenseCount: 0, categories: {} };
      existing.totalAmount += Number(row.totalAmount);
      existing.expenseCount += row.expenseCount;
      existing.categories[row.category.name] = (existing.categories[row.category.name] ?? 0) + Number(row.totalAmount);
      grouped.set(key, existing);
    }
    return [...grouped.values()];
  }

  async monthly(input: { tenantId: string; plantIds?: string[]; plantId?: string; categoryId?: string; dateFrom?: string; dateTo?: string }) {
    const rows = await this.getSummaryRows(input);
    const grouped = new Map<string, { month: string; totalAmount: number; expenseCount: number; categories: Record<string, number> }>();
    for (const row of rows) {
      const key = bucketDate(row.summaryDate, "month");
      const existing = grouped.get(key) ?? { month: key, totalAmount: 0, expenseCount: 0, categories: {} };
      existing.totalAmount += Number(row.totalAmount);
      existing.expenseCount += row.expenseCount;
      existing.categories[row.category.name] = (existing.categories[row.category.name] ?? 0) + Number(row.totalAmount);
      grouped.set(key, existing);
    }
    return [...grouped.values()];
  }

  async plantWise(input: { tenantId: string; plantIds?: string[]; plantId?: string; categoryId?: string; dateFrom?: string; dateTo?: string }) {
    const rows = await this.getSummaryRows(input);
    const grouped = new Map<string, { plantId: string; plantName: string; totalAmount: number; expenseCount: number; categories: Record<string, number> }>();
    for (const row of rows) {
      const existing = grouped.get(row.plantId) ?? { plantId: row.plantId, plantName: row.plant.name, totalAmount: 0, expenseCount: 0, categories: {} };
      existing.totalAmount += Number(row.totalAmount);
      existing.expenseCount += row.expenseCount;
      existing.categories[row.category.name] = (existing.categories[row.category.name] ?? 0) + Number(row.totalAmount);
      grouped.set(row.plantId, existing);
    }
    return [...grouped.values()].sort((a, b) => b.totalAmount - a.totalAmount);
  }
}
