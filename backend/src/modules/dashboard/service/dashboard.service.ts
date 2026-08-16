import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { AlertsRepository } from "../../alerts/repository/alerts.repository";
import { DashboardSyncRepository } from "../../dashboard-sync/repository/dashboard-sync.repository";
import { DashboardActionItemsRepository } from "../repository/dashboard-action-items.repository";
import { DashboardRepository } from "../repository/dashboard.repository";
import {
  DashboardPeriod,
  DASHBOARD_TIMEZONE,
  listDashboardLocalDates,
  resolveDashboardRange
} from "../utils/dashboard-period";

type DashboardRole = "Owner" | "Manager" | "Supervisor" | "Accountant" | string;

type AnalyticsInput = {
  tenantId: string;
  userId: string;
  roleName: DashboardRole;
  plantId?: string;
  period?: DashboardPeriod;
  dateFrom?: string;
  dateTo?: string;
  ipAddress?: string;
};

export class DashboardService {
  private readonly repo = new DashboardRepository();
  private readonly actionItemsRepo = new DashboardActionItemsRepository();
  private readonly alertsRepo = new AlertsRepository();
  private readonly cacheRepo = new DashboardSyncRepository();
  private readonly auditRepository = new AuditRepository();

  private async scopedPlantIds(tenantId: string, userId: string, plantId?: string) {
    const user = await prisma.user.findFirst({
      where: { tenantId, id: userId, status: "ACTIVE", deletedAt: null },
      select: { role: { select: { name: true } } }
    });
    if (!user) throw new AppError("Unauthorized", 401, "AUTH_UNAUTHORIZED");

    if (user.role.name === "Owner") {
      if (plantId) {
        const plant = await prisma.plant.findFirst({
          where: { tenantId, id: plantId, status: "ACTIVE", deletedAt: null },
          select: { id: true }
        });
        if (!plant) {
          throw new AppError("You are not authorized to access dashboard for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
        }
      }
      return undefined;
    }

    const memberships = await prisma.userPlant.findMany({
      where: {
        tenantId,
        userId,
        isActive: true,
        plant: { status: "ACTIVE", deletedAt: null }
      },
      select: { plantId: true }
    });
    if (memberships.length === 0) {
      throw new AppError("No active plant access is assigned to this user", 403, "PLANT_ACCESS_REQUIRED");
    }
    if (plantId && !memberships.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access dashboard for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
    return memberships.map((row) => row.plantId);
  }

  private visibility(roleName: DashboardRole) {
    if (roleName === "Supervisor") return { operational: true, financial: false, labour: true, cashier: false };
    if (roleName === "Accountant") return { operational: false, financial: true, labour: false, cashier: true };
    return { operational: true, financial: true, labour: true, cashier: true };
  }

  private async analyticsScope(input: Pick<AnalyticsInput, "tenantId" | "userId" | "roleName" | "plantId">) {
    if (input.roleName === "Owner") {
      const activePlants = await prisma.plant.findMany({
        where: { tenantId: input.tenantId, status: "ACTIVE", deletedAt: null },
        select: { id: true }
      });
      if (input.plantId && !activePlants.some((plant) => plant.id === input.plantId)) {
        throw new AppError("You are not authorized to access dashboard for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
      }
      return {
        tenantId: input.tenantId,
        plantId: input.plantId,
        plantIds: input.plantId ? [input.plantId] : activePlants.map((plant) => plant.id),
        accountScope: input.plantId ? ("PLANTS" as const) : ("TENANT" as const),
        scopeType: input.plantId ? ("PLANT" as const) : ("ALL_ALLOWED" as const)
      };
    }

    const memberships = await prisma.userPlant.findMany({
      where: { tenantId: input.tenantId, userId: input.userId, isActive: true, plant: { status: "ACTIVE", deletedAt: null } },
      select: { plantId: true }
    });
    if (memberships.length === 0) {
      throw new AppError("No active plant access is assigned to this user", 403, "PLANT_ACCESS_REQUIRED");
    }
    if (input.plantId && !memberships.some((row) => row.plantId === input.plantId)) {
      throw new AppError("You are not authorized to access dashboard for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
    const plantIds = input.plantId ? [input.plantId] : memberships.map((row) => row.plantId);
    return {
      tenantId: input.tenantId,
      plantId: input.plantId,
      plantIds,
      accountScope: "PLANTS" as const,
      scopeType: input.plantId ? ("PLANT" as const) : ("ALL_ALLOWED" as const)
    };
  }

  private comparison(current: number, previous: number) {
    if (previous === 0) return current === 0 ? 0 : null;
    return Number((((current - previous) / Math.abs(previous)) * 100).toFixed(2));
  }

  private metadata(
    input: AnalyticsInput,
    scope: Awaited<ReturnType<DashboardService["analyticsScope"]>>,
    range: ReturnType<typeof resolveDashboardRange>
  ) {
    return {
      period: range.period,
      dateFrom: range.dateFrom,
      dateTo: range.dateTo,
      comparisonDateFrom: range.comparisonDateFrom,
      comparisonDateTo: range.comparisonDateTo,
      timezone: DASHBOARD_TIMEZONE,
      generatedAt: new Date().toISOString(),
      scope: { type: scope.scopeType, plantId: input.plantId ?? null, plantIds: scope.plantIds },
      customerDueBasis: scope.accountScope === "TENANT" ? "CUSTOMER_ACCOUNT_SUMMARY" : "SCOPED_SALE_DUE",
      vendorPayableBasis: scope.accountScope === "TENANT" ? "VENDOR_ACCOUNT_SUMMARY" : "SCOPED_PURCHASE_DUE"
    };
  }

  private async auditAnalyticsView(input: AnalyticsInput, view: string) {
    await this.auditRepository.createLog({
      tenantId: input.tenantId,
      userId: input.userId,
      action: "DASHBOARD_VIEWED",
      entityType: view,
      newValue: { roleName: input.roleName, plantId: input.plantId ?? null, period: input.period ?? "TODAY" },
      ipAddress: input.ipAddress
    });
  }

  async summary(input: { tenantId: string; userId: string; roleName: string; plantId?: string; ipAddress?: string }) {
    const plantIds = await this.scopedPlantIds(input.tenantId, input.userId, input.plantId);
    const summary = await this.repo.getSummary({ tenantId: input.tenantId, plantId: input.plantId, plantIds });
    await this.cacheRepo.upsertCache({
      tenantId: input.tenantId,
      userId: input.userId,
      dashboardType: "summary",
      payload: summary,
      ttlMinutes: 30
    });
    await this.auditRepository.createLog({
      tenantId: input.tenantId,
      userId: input.userId,
      action: "DASHBOARD_VIEWED",
      entityType: "dashboard_summary",
      newValue: { roleName: input.roleName, plantId: input.plantId ?? null },
      ipAddress: input.ipAddress
    });
    return summary;
  }

  async alerts(input: { tenantId: string; userId: string; plantId?: string; unresolvedOnly?: boolean }) {
    const plantIds = await this.scopedPlantIds(input.tenantId, input.userId, input.plantId);
    const [rows, total] = await Promise.all([
      this.alertsRepo.list({
        tenantId: input.tenantId,
        plantId: input.plantId,
        plantIds,
        unresolvedOnly: input.unresolvedOnly,
        page: 1,
        pageSize: 50
      }),
      this.alertsRepo.count({
        tenantId: input.tenantId,
        plantId: input.plantId,
        plantIds,
        unresolvedOnly: input.unresolvedOnly
      })
    ]);
    const payload = { rows, total, generatedAt: new Date().toISOString() };
    await this.cacheRepo.upsertCache({
      tenantId: input.tenantId,
      userId: input.userId,
      dashboardType: "alerts",
      payload,
      ttlMinutes: 15
    });
    return payload;
  }

  async overview(input: AnalyticsInput) {
    const range = resolveDashboardRange(input);
    const scope = await this.analyticsScope(input);
    const visibility = this.visibility(input.roleName);
    const [current, previous, snapshot] = await Promise.all([
      this.repo.getPeriodMetrics(scope, { from: range.from, toExclusive: range.toExclusive }, visibility),
      this.repo.getPeriodMetrics(scope, { from: range.comparisonFrom, toExclusive: range.comparisonToExclusive }, visibility),
      this.repo.getSnapshotMetrics(scope, visibility)
    ]);

    const payload = {
      metadata: this.metadata(input, scope, range),
      visibility,
      operational: visibility.operational
        ? {
            production: {
              quantity: current.production.quantity,
              count: current.production.count,
              previousQuantity: previous.production.quantity,
              changePct: this.comparison(current.production.quantity, previous.production.quantity),
              href: "/dashboard/production"
            },
            rawMaterialStock: { ...snapshot.rawMaterialStock, href: "/dashboard/inventory" },
            finishedStock: { ...snapshot.finishedStock, href: "/dashboard/production" },
            labour: visibility.labour
              ? {
                  workCost: current.labourWork.amount,
                  workEntries: current.labourWork.count,
                  outstanding: snapshot.labourOutstanding,
                  previousWorkCost: previous.labourWork.amount,
                  changePct: this.comparison(current.labourWork.amount, previous.labourWork.amount),
                  href: "/dashboard/labour"
                }
              : null,
            alerts: { ...snapshot.alerts, href: "/dashboard/alerts" }
          }
        : null,
      financial: visibility.financial
        ? {
            sales: {
              amount: current.sales.amount,
              count: current.sales.count,
              dueAmount: current.sales.dueAmount,
              previousAmount: previous.sales.amount,
              changePct: this.comparison(current.sales.amount, previous.sales.amount),
              href: "/dashboard/sales"
            },
            purchases: {
              amount: current.purchases.amount,
              count: current.purchases.count,
              dueAmount: current.purchases.dueAmount,
              previousAmount: previous.purchases.amount,
              changePct: this.comparison(current.purchases.amount, previous.purchases.amount),
              href: "/dashboard/material-purchases"
            },
            expenses: {
              amount: current.expenses.amount,
              count: current.expenses.count,
              previousAmount: previous.expenses.amount,
              changePct: this.comparison(current.expenses.amount, previous.expenses.amount),
              href: "/dashboard/expenses"
            },
            customerCollections: {
              ...current.customerCollections,
              previousAmount: previous.customerCollections.amount,
              changePct: this.comparison(current.customerCollections.amount, previous.customerCollections.amount),
              href: "/dashboard/customers"
            },
            vendorPayments: {
              ...current.vendorPayments,
              previousAmount: previous.vendorPayments.amount,
              changePct: this.comparison(current.vendorPayments.amount, previous.vendorPayments.amount),
              href: "/dashboard/vendors"
            },
            customerDue: {
              amount: snapshot.customerDue,
              availableAdvance: snapshot.customerAdvance,
              basis: scope.accountScope === "TENANT" ? "CUSTOMER_ACCOUNT_SUMMARY" : "SCOPED_SALE_DUE",
              href: "/dashboard/customers"
            },
            vendorPayable: {
              amount: snapshot.vendorPayable,
              availableAdvance: snapshot.vendorAdvance,
              basis: scope.accountScope === "TENANT" ? "VENDOR_ACCOUNT_SUMMARY" : "SCOPED_PURCHASE_DUE",
              href: "/dashboard/vendors"
            },
            cashier: visibility.cashier ? { ...snapshot.cashier, href: "/dashboard/cashiers" } : null
          }
        : null
    };

    const cacheKey = ["overview", input.plantId ?? "all", range.period, range.dateFrom, range.dateTo].join(":");
    await Promise.all([
      this.cacheRepo.upsertCache({
        tenantId: input.tenantId,
        userId: input.userId,
        dashboardType: cacheKey,
        payload,
        ttlMinutes: 30
      }),
      this.auditAnalyticsView(input, "dashboard_overview")
    ]);
    return payload;
  }

  async trends(input: AnalyticsInput) {
    const range = resolveDashboardRange(input);
    const scope = await this.analyticsScope(input);
    const visibility = this.visibility(input.roleName);
    const raw = await this.repo.getTrends(scope, { from: range.from, toExclusive: range.toExclusive }, visibility);
    const byDate = <T extends { date: string; value: number }>(rows: T[]) => new Map(rows.map((row) => [row.date, row.value]));
    const production = byDate(raw.production);
    const sales = byDate(raw.sales);
    const purchases = byDate(raw.purchases);
    const expenses = byDate(raw.expenses);
    const rows = listDashboardLocalDates(range).map((date) => ({
      date,
      productionQuantity: visibility.operational ? production.get(date) ?? 0 : null,
      salesAmount: visibility.financial ? sales.get(date) ?? 0 : null,
      purchaseAmount: visibility.financial ? purchases.get(date) ?? 0 : null,
      expenseAmount: visibility.financial ? expenses.get(date) ?? 0 : null
    }));
    await this.auditAnalyticsView(input, "dashboard_trends");
    return { metadata: this.metadata(input, scope, range), visibility, rows };
  }

  async actionItems(input: AnalyticsInput) {
    const range = resolveDashboardRange(input);
    const scope = await this.analyticsScope(input);
    const visibility = this.visibility(input.roleName);
    const data = await this.actionItemsRepo.get(scope, { from: range.from, toExclusive: range.toExclusive }, visibility);
    await this.auditAnalyticsView(input, "dashboard_action_items");
    return {
      metadata: this.metadata(input, scope, range),
      visibility,
      ...data,
      links: {
        customers: "/dashboard/customers",
        vendors: "/dashboard/vendors",
        labour: "/dashboard/labour",
        inventory: "/dashboard/inventory",
        sales: "/dashboard/sales",
        purchases: "/dashboard/material-purchases",
        alerts: "/dashboard/alerts"
      }
    };
  }

  async plantComparison(input: AnalyticsInput) {
    const range = resolveDashboardRange(input);
    const scope = await this.analyticsScope(input);
    const visibility = this.visibility(input.roleName);
    const rows = await this.repo.getPlantComparison(
      scope,
      { from: range.from, toExclusive: range.toExclusive },
      visibility
    );
    await this.auditAnalyticsView(input, "dashboard_plant_comparison");
    return { metadata: this.metadata(input, scope, range), visibility, rows };
  }
}
