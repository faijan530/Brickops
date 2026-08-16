import { Prisma } from "@prisma/client";
import { endOfDay, startOfDay } from "date-fns";
import { prisma } from "../../../core/prisma/client";

type AnalyticsScope = {
  tenantId: string;
  plantId?: string;
  plantIds?: string[];
  accountScope: "TENANT" | "PLANTS";
};

type MetricRange = { from: Date; toExclusive: Date };
type Visibility = { operational: boolean; financial: boolean; labour: boolean; cashier: boolean };

type DailyValueRow = { day: string; value: Prisma.Decimal | bigint | number | string | null };

export class DashboardRepository {
  private plantFilter(input: { plantId?: string; plantIds?: string[] }) {
    if (input.plantId) return { plantId: input.plantId };
    if (input.plantIds && input.plantIds.length > 0) return { plantId: { in: input.plantIds } };
    return {};
  }

  private analyticsPlantFilter(input: AnalyticsScope) {
    if (input.plantId) return { plantId: input.plantId };
    if (input.plantIds !== undefined) return { plantId: { in: input.plantIds } };
    return {};
  }

  private analyticsPlantSql(input: AnalyticsScope) {
    if (input.plantId) return Prisma.sql`AND "plantId" = CAST(${input.plantId} AS uuid)`;
    if (input.plantIds !== undefined) {
      if (input.plantIds.length === 0) return Prisma.sql`AND 1 = 0`;
      return Prisma.sql`AND "plantId"::text IN (${Prisma.join(input.plantIds)})`;
    }
    return Prisma.empty;
  }

  private analyticsSalePlantSql(input: AnalyticsScope, alias: string) {
    if (input.plantId) return Prisma.sql`AND ${Prisma.raw(alias)}."plantId" = CAST(${input.plantId} AS uuid)`;
    if (input.plantIds !== undefined) {
      if (input.plantIds.length === 0) return Prisma.sql`AND 1 = 0`;
      return Prisma.sql`AND ${Prisma.raw(alias)}."plantId"::text IN (${Prisma.join(input.plantIds)})`;
    }
    return Prisma.empty;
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

  private async customerCollections(scope: AnalyticsScope, range: MetricRange) {
    if (scope.accountScope === "TENANT") {
      const aggregate = await prisma.customerPayment.aggregate({
        where: { tenantId: scope.tenantId, status: "ACTIVE", paymentDate: { gte: range.from, lt: range.toExclusive } },
        _sum: { amount: true },
        _count: { _all: true }
      });
      return { amount: Number(aggregate._sum.amount ?? 0), count: aggregate._count._all, attribution: "TENANT_PAYMENTS" as const };
    }

    const plantFilter = this.analyticsPlantFilter(scope);
    const aggregate = await prisma.customerPaymentAllocation.aggregate({
      where: {
        tenantId: scope.tenantId,
        payment: { status: "ACTIVE", paymentDate: { gte: range.from, lt: range.toExclusive } },
        sale: { tenantId: scope.tenantId, salesStatus: "COMPLETED", ...plantFilter }
      },
      _sum: { amount: true },
      _count: { _all: true }
    });
    return {
      amount: Number(aggregate._sum.amount ?? 0),
      count: aggregate._count._all,
      attribution: "ALLOCATED_TO_SCOPED_SALES" as const
    };
  }

  async getPeriodMetrics(scope: AnalyticsScope, range: MetricRange, visibility: Visibility) {
    const plantFilter = this.analyticsPlantFilter(scope);
    const zeroAggregate = { amount: 0, count: 0 };

    const [production, labourWork, sales, purchases, expenses, customerCollections, vendorPayments] = await Promise.all([
      visibility.operational
        ? prisma.production.aggregate({
            where: { tenantId: scope.tenantId, ...plantFilter, productionDate: { gte: range.from, lt: range.toExclusive } },
            _sum: { quantityProduced: true },
            _count: { _all: true }
          })
        : null,
      visibility.labour
        ? prisma.labourWorkEntry.aggregate({
            where: { tenantId: scope.tenantId, ...plantFilter, status: "ACTIVE", workDate: { gte: range.from, lt: range.toExclusive } },
            _sum: { finalAmount: true },
            _count: { _all: true }
          })
        : null,
      visibility.financial
        ? prisma.sale.aggregate({
            where: { tenantId: scope.tenantId, ...plantFilter, salesStatus: "COMPLETED", salesDate: { gte: range.from, lt: range.toExclusive } },
            _sum: { totalAmount: true, dueAmount: true },
            _count: { _all: true }
          })
        : null,
      visibility.financial
        ? prisma.materialPurchase.aggregate({
            where: { tenantId: scope.tenantId, ...plantFilter, purchaseDate: { gte: range.from, lt: range.toExclusive } },
            _sum: { totalAmount: true, dueAmount: true },
            _count: { _all: true }
          })
        : null,
      visibility.financial
        ? prisma.expense.aggregate({
            where: { tenantId: scope.tenantId, ...plantFilter, status: "ACTIVE", expenseDate: { gte: range.from, lt: range.toExclusive } },
            _sum: { amount: true },
            _count: { _all: true }
          })
        : null,
      visibility.financial ? this.customerCollections(scope, range) : Promise.resolve({ ...zeroAggregate, attribution: "HIDDEN" as const }),
      visibility.financial
        ? prisma.vendorPayment.aggregate({
            where: {
              tenantId: scope.tenantId,
              ...(scope.accountScope === "TENANT" ? {} : plantFilter),
              paymentDate: { gte: range.from, lt: range.toExclusive }
            },
            _sum: { amount: true },
            _count: { _all: true }
          })
        : null
    ]);

    return {
      production: { quantity: Number(production?._sum.quantityProduced ?? 0), count: production?._count._all ?? 0 },
      labourWork: { amount: Number(labourWork?._sum.finalAmount ?? 0), count: labourWork?._count._all ?? 0 },
      sales: { amount: Number(sales?._sum.totalAmount ?? 0), dueAmount: Number(sales?._sum.dueAmount ?? 0), count: sales?._count._all ?? 0 },
      purchases: {
        amount: Number(purchases?._sum.totalAmount ?? 0),
        dueAmount: Number(purchases?._sum.dueAmount ?? 0),
        count: purchases?._count._all ?? 0
      },
      expenses: { amount: Number(expenses?._sum.amount ?? 0), count: expenses?._count._all ?? 0 },
      customerCollections,
      vendorPayments: { amount: Number(vendorPayments?._sum.amount ?? 0), count: vendorPayments?._count._all ?? 0 }
    };
  }

  async getSnapshotMetrics(scope: AnalyticsScope, visibility: Visibility) {
    const plantFilter = this.analyticsPlantFilter(scope);
    const [materialCount, lowStockCount, finished, labourOutstanding, openAlerts, criticalAlerts, customerDue, vendorPayable, customerAdvance, vendorAdvance, activeCashiers, cashierLedger] =
      await Promise.all([
        visibility.operational ? prisma.materialStock.count({ where: { tenantId: scope.tenantId, ...plantFilter } }) : 0,
        visibility.operational
          ? prisma.materialStock.count({
              where: { tenantId: scope.tenantId, ...plantFilter, currentQuantity: { lt: prisma.materialStock.fields.lowStockThreshold } }
            })
          : 0,
        visibility.operational
          ? prisma.finishedGoodsStock.aggregate({
              where: { tenantId: scope.tenantId, ...plantFilter },
              _sum: { availableQuantity: true, damagedQuantity: true },
              _count: { _all: true }
            })
          : null,
        visibility.labour
          ? prisma.labourAccountSummary.aggregate({
              where: { tenantId: scope.tenantId, ...plantFilter },
              _sum: { currentOutstanding: true }
            })
          : null,
        prisma.alert.count({ where: { tenantId: scope.tenantId, ...plantFilter, isResolved: false } }),
        prisma.alert.count({ where: { tenantId: scope.tenantId, ...plantFilter, isResolved: false, severity: "CRITICAL" } }),
        visibility.financial
          ? scope.accountScope === "TENANT"
            ? prisma.customerAccountSummary.aggregate({ where: { tenantId: scope.tenantId }, _sum: { currentOutstanding: true } })
            : prisma.sale.aggregate({
                where: { tenantId: scope.tenantId, ...plantFilter, salesStatus: "COMPLETED" },
                _sum: { dueAmount: true }
              })
          : null,
        visibility.financial
          ? scope.accountScope === "TENANT"
            ? prisma.vendorAccountSummary.aggregate({ where: { tenantId: scope.tenantId }, _sum: { currentOutstanding: true } })
            : prisma.materialPurchase.aggregate({ where: { tenantId: scope.tenantId, ...plantFilter }, _sum: { dueAmount: true } })
          : null,
        visibility.financial && scope.accountScope === "TENANT"
          ? prisma.customerAccountSummary.aggregate({ where: { tenantId: scope.tenantId }, _sum: { availableAdvance: true } })
          : null,
        visibility.financial && scope.accountScope === "TENANT"
          ? prisma.vendorAccountSummary.aggregate({ where: { tenantId: scope.tenantId }, _sum: { availableAdvance: true } })
          : null,
        visibility.cashier ? prisma.cashier.count({ where: { tenantId: scope.tenantId, ...plantFilter, isActive: true } }) : 0,
        visibility.cashier
          ? prisma.cashierLedger.aggregate({
              where: { tenantId: scope.tenantId, ...plantFilter, status: "ACTIVE", cashier: { isActive: true } },
              _sum: { creditAmount: true, debitAmount: true }
            })
          : null
      ]);

    const cashierCredit = Number(cashierLedger?._sum.creditAmount ?? 0);
    const cashierDebit = Number(cashierLedger?._sum.debitAmount ?? 0);

    return {
      rawMaterialStock: { itemCount: materialCount, lowStockCount },
      finishedStock: {
        itemCount: finished?._count._all ?? 0,
        availableQuantity: Number(finished?._sum.availableQuantity ?? 0),
        damagedQuantity: Number(finished?._sum.damagedQuantity ?? 0)
      },
      labourOutstanding: Number(labourOutstanding?._sum.currentOutstanding ?? 0),
      alerts: { openCount: openAlerts, criticalCount: criticalAlerts },
      customerDue: Number((customerDue as any)?._sum?.currentOutstanding ?? (customerDue as any)?._sum?.dueAmount ?? 0),
      vendorPayable: Number((vendorPayable as any)?._sum?.currentOutstanding ?? (vendorPayable as any)?._sum?.dueAmount ?? 0),
      customerAdvance: customerAdvance ? Number(customerAdvance._sum.availableAdvance ?? 0) : null,
      vendorAdvance: vendorAdvance ? Number(vendorAdvance._sum.availableAdvance ?? 0) : null,
      cashier: { activeCount: activeCashiers, accountableBalance: cashierCredit - cashierDebit }
    };
  }

  async getTrends(scope: AnalyticsScope, range: MetricRange, visibility: Visibility) {
    const plantSql = this.analyticsPlantSql(scope);
    const productionPromise = visibility.operational
      ? prisma.$queryRaw<DailyValueRow[]>(Prisma.sql`
          SELECT to_char("productionDate" + interval '5 hours 30 minutes', 'YYYY-MM-DD') AS day,
                 COALESCE(SUM("quantityProduced"), 0) AS value
          FROM "Production"
          WHERE "tenantId" = CAST(${scope.tenantId} AS uuid)
            ${plantSql}
            AND "productionDate" >= ${range.from}
            AND "productionDate" < ${range.toExclusive}
          GROUP BY day ORDER BY day`)
      : Promise.resolve([]);
    const salesPromise = visibility.financial
      ? prisma.$queryRaw<DailyValueRow[]>(Prisma.sql`
          SELECT to_char("salesDate" + interval '5 hours 30 minutes', 'YYYY-MM-DD') AS day,
                 COALESCE(SUM("totalAmount"), 0) AS value
          FROM "Sale"
          WHERE "tenantId" = CAST(${scope.tenantId} AS uuid)
            ${plantSql}
            AND "salesStatus" = 'COMPLETED'
            AND "salesDate" >= ${range.from}
            AND "salesDate" < ${range.toExclusive}
          GROUP BY day ORDER BY day`)
      : Promise.resolve([]);
    const purchasePromise = visibility.financial
      ? prisma.$queryRaw<DailyValueRow[]>(Prisma.sql`
          SELECT to_char("purchaseDate" + interval '5 hours 30 minutes', 'YYYY-MM-DD') AS day,
                 COALESCE(SUM("totalAmount"), 0) AS value
          FROM "MaterialPurchase"
          WHERE "tenantId" = CAST(${scope.tenantId} AS uuid)
            ${plantSql}
            AND "purchaseDate" >= ${range.from}
            AND "purchaseDate" < ${range.toExclusive}
          GROUP BY day ORDER BY day`)
      : Promise.resolve([]);
    const expensePromise = visibility.financial
      ? prisma.$queryRaw<DailyValueRow[]>(Prisma.sql`
          SELECT to_char("expenseDate" + interval '5 hours 30 minutes', 'YYYY-MM-DD') AS day,
                 COALESCE(SUM("amount"), 0) AS value
          FROM "Expense"
          WHERE "tenantId" = CAST(${scope.tenantId} AS uuid)
            ${plantSql}
            AND "status" = 'ACTIVE'
            AND "expenseDate" >= ${range.from}
            AND "expenseDate" < ${range.toExclusive}
          GROUP BY day ORDER BY day`)
      : Promise.resolve([]);

    const [production, sales, purchases, expenses] = await Promise.all([productionPromise, salesPromise, purchasePromise, expensePromise]);
    return {
      production: production.map((row) => ({ date: row.day, value: Number(row.value ?? 0) })),
      sales: sales.map((row) => ({ date: row.day, value: Number(row.value ?? 0) })),
      purchases: purchases.map((row) => ({ date: row.day, value: Number(row.value ?? 0) })),
      expenses: expenses.map((row) => ({ date: row.day, value: Number(row.value ?? 0) }))
    };
  }

  async getPlantComparison(scope: AnalyticsScope, range: MetricRange, visibility: Visibility) {
    const allowedPlantIds = scope.plantId ? [scope.plantId] : scope.plantIds ?? [];
    if (allowedPlantIds.length === 0) return [];
    const where = { tenantId: scope.tenantId, plantId: { in: allowedPlantIds } };
    const [plants, production, sales, purchases, expenses, finished] = await Promise.all([
      prisma.plant.findMany({ where: { tenantId: scope.tenantId, id: { in: allowedPlantIds } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
      visibility.operational
        ? prisma.production.groupBy({
            by: ["plantId"],
            where: { ...where, productionDate: { gte: range.from, lt: range.toExclusive } },
            _sum: { quantityProduced: true },
            _count: { _all: true }
          })
        : [],
      visibility.financial
        ? prisma.sale.groupBy({
            by: ["plantId"],
            where: { ...where, salesStatus: "COMPLETED", salesDate: { gte: range.from, lt: range.toExclusive } },
            _sum: { totalAmount: true, dueAmount: true },
            _count: { _all: true }
          })
        : [],
      visibility.financial
        ? prisma.materialPurchase.groupBy({
            by: ["plantId"],
            where: { ...where, purchaseDate: { gte: range.from, lt: range.toExclusive } },
            _sum: { totalAmount: true, dueAmount: true },
            _count: { _all: true }
          })
        : [],
      visibility.financial
        ? prisma.expense.groupBy({
            by: ["plantId"],
            where: { ...where, status: "ACTIVE", expenseDate: { gte: range.from, lt: range.toExclusive } },
            _sum: { amount: true },
            _count: { _all: true }
          })
        : [],
      visibility.operational
        ? prisma.finishedGoodsStock.groupBy({
            by: ["plantId"],
            where,
            _sum: { availableQuantity: true, damagedQuantity: true }
          })
        : []
    ]);

    return plants.map((plant) => {
      const prod = production.find((row) => row.plantId === plant.id);
      const sale = sales.find((row) => row.plantId === plant.id);
      const purchase = purchases.find((row) => row.plantId === plant.id);
      const expense = expenses.find((row) => row.plantId === plant.id);
      const stock = finished.find((row) => row.plantId === plant.id);
      return {
        plant,
        operational: visibility.operational
          ? {
              productionQuantity: Number(prod?._sum.quantityProduced ?? 0),
              productionCount: prod?._count._all ?? 0,
              finishedAvailable: Number(stock?._sum.availableQuantity ?? 0),
              finishedDamaged: Number(stock?._sum.damagedQuantity ?? 0)
            }
          : null,
        financial: visibility.financial
          ? {
              salesAmount: Number(sale?._sum.totalAmount ?? 0),
              salesDue: Number(sale?._sum.dueAmount ?? 0),
              purchaseAmount: Number(purchase?._sum.totalAmount ?? 0),
              vendorDue: Number(purchase?._sum.dueAmount ?? 0),
              expenseAmount: Number(expense?._sum.amount ?? 0)
            }
          : null
      };
    });
  }
}
