import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { PlanUsageService } from "./plan-usage.service";

const PERIOD_DAYS = { TODAY: 1, "7D": 7, "30D": 30, "90D": 90 } as const;
export type UsagePeriod = keyof typeof PERIOD_DAYS;

function daysFor(period?: string) {
  const normalized = (period ?? "30D").toUpperCase() as UsagePeriod;
  return PERIOD_DAYS[normalized] ?? 30;
}

function since(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - Math.max(0, days - 1));
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

function numeric<T extends Record<string, unknown>>(row: T) {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === "bigint" ? Number(v) : v])) as T;
}

export class UsageAnalyticsService {
  private readonly planUsage = new PlanUsageService();

  async tenantSummary(tenantId: string, period = "30D") {
    const days = daysFor(period);
    const start = since(days);
    const [summaryRows, modules, planUsage] = await Promise.all([
      prisma.$queryRaw<Array<{
        activeDays: bigint; activeUsers: bigint; meaningfulActions: bigint; businessEntries: bigint;
        firstActivityAt: Date | null; lastActivityAt: Date | null; lastMeaningfulActivityAt: Date | null;
        webActivityCount: bigint; androidActivityCount: bigint;
      }>>(Prisma.sql`
        SELECT
          COUNT(*) FILTER (WHERE d."meaningfulActionCount" > 0) AS "activeDays",
          COALESCE((SELECT COUNT(DISTINCT u."userId") FROM public."TenantUserUsageDaily" u WHERE u."tenantId" = ${tenantId}::uuid AND u."businessDate" >= ${start}::date), 0) AS "activeUsers",
          COALESCE(SUM(d."meaningfulActionCount"), 0) AS "meaningfulActions",
          COALESCE(SUM(d."purchaseCount" + d."productionCount" + d."saleCount" + d."materialSaleCount" + d."customerPaymentCount" + d."vendorPaymentCount" + d."labourWorkCount" + d."labourPaymentCount" + d."expenseCount"), 0) AS "businessEntries",
          MIN(d."firstActivityAt") AS "firstActivityAt", MAX(d."lastActivityAt") AS "lastActivityAt",
          MAX(d."lastMeaningfulActivityAt") AS "lastMeaningfulActivityAt",
          COALESCE(SUM(d."webActivityCount"), 0) AS "webActivityCount",
          COALESCE(SUM(d."androidActivityCount"), 0) AS "androidActivityCount"
        FROM public."TenantUsageDaily" d
        WHERE d."tenantId" = ${tenantId}::uuid AND d."businessDate" >= ${start}::date
      `),
      prisma.$queryRaw<Array<{ moduleCode: string; actions: bigint; lastUsedAt: Date }>>(Prisma.sql`
        SELECT e."moduleCode", COUNT(*) AS "actions", MAX(e."occurredAt") AS "lastUsedAt"
        FROM public."ProductUsageEvent" e
        WHERE e."tenantId" = ${tenantId}::uuid AND e."occurredAt" >= ${start}
        GROUP BY e."moduleCode" ORDER BY COUNT(*) DESC, e."moduleCode" ASC
      `),
      this.planUsage.current(tenantId)
    ]);
    const row = summaryRows[0] ?? { activeDays: 0n, activeUsers: 0n, meaningfulActions: 0n, businessEntries: 0n, firstActivityAt: null, lastActivityAt: null, lastMeaningfulActivityAt: null, webActivityCount: 0n, androidActivityCount: 0n };
    return {
      period: `${days}D`,
      ...numeric(row),
      firstActivityAt: row.firstActivityAt?.toISOString() ?? null,
      lastActivityAt: row.lastActivityAt?.toISOString() ?? null,
      lastMeaningfulActivityAt: row.lastMeaningfulActivityAt?.toISOString() ?? null,
      modulesUsed: modules.length,
      modules: modules.map((m) => ({ moduleCode: m.moduleCode, actions: Number(m.actions), lastUsedAt: m.lastUsedAt.toISOString() })),
      planUsage
    };
  }

  async tenantUsers(tenantId: string, period = "30D") {
    const start = since(daysFor(period));
    const rows = await prisma.$queryRaw<Array<{
      userId: string; fullName: string; roleName: string; activeDays: bigint; meaningfulActions: bigint;
      lastActiveAt: Date | null; webActivityCount: bigint; androidActivityCount: bigint;
    }>>(Prisma.sql`
      SELECT u."id" AS "userId", u."fullName", r."name" AS "roleName",
        COUNT(*) FILTER (WHERE d."meaningfulActionCount" > 0) AS "activeDays",
        COALESCE(SUM(d."meaningfulActionCount"), 0) AS "meaningfulActions",
        MAX(d."lastActivityAt") AS "lastActiveAt",
        COALESCE(SUM(d."webActivityCount"), 0) AS "webActivityCount",
        COALESCE(SUM(d."androidActivityCount"), 0) AS "androidActivityCount"
      FROM public."User" u
      JOIN public."Role" r ON r."id" = u."roleId"
      LEFT JOIN public."TenantUserUsageDaily" d ON d."userId" = u."id" AND d."tenantId" = u."tenantId" AND d."businessDate" >= ${start}::date
      WHERE u."tenantId" = ${tenantId}::uuid AND u."deletedAt" IS NULL
      GROUP BY u."id", u."fullName", r."name"
      ORDER BY MAX(d."lastActivityAt") DESC NULLS LAST, u."fullName" ASC
    `);
    return rows.map((row) => ({
      ...numeric(row),
      lastActiveAt: row.lastActiveAt?.toISOString() ?? null,
      mainSurface: Number(row.androidActivityCount) > Number(row.webActivityCount) ? "ANDROID" : Number(row.webActivityCount) > 0 ? "WEB" : "UNKNOWN"
    }));
  }

  async trend(tenantId: string, period = "30D") {
    const days = daysFor(period);
    const start = since(days);
    const rows = await prisma.$queryRaw<Array<{ businessDate: Date; meaningfulActions: bigint; sales: bigint; production: bigint; payments: bigint; expenses: bigint }>>(Prisma.sql`
      SELECT d."businessDate",
        d."meaningfulActionCount"::bigint AS "meaningfulActions",
        (d."saleCount" + d."materialSaleCount")::bigint AS "sales",
        d."productionCount"::bigint AS "production",
        (d."customerPaymentCount" + d."vendorPaymentCount" + d."labourPaymentCount")::bigint AS "payments",
        d."expenseCount"::bigint AS "expenses"
      FROM public."TenantUsageDaily" d
      WHERE d."tenantId" = ${tenantId}::uuid AND d."businessDate" >= ${start}::date
      ORDER BY d."businessDate" ASC
    `);
    return rows.map((row) => ({
      date: row.businessDate.toISOString().slice(0, 10),
      meaningfulActions: Number(row.meaningfulActions), sales: Number(row.sales), production: Number(row.production), payments: Number(row.payments), expenses: Number(row.expenses)
    }));
  }

  async activity(tenantId: string, limit = 50) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const rows = await prisma.$queryRaw<Array<{ occurredAt: Date; eventCode: string; moduleCode: string; surface: string; userName: string | null }>>(Prisma.sql`
      SELECT e."occurredAt", e."eventCode", e."moduleCode", e."surface", u."fullName" AS "userName"
      FROM public."ProductUsageEvent" e
      LEFT JOIN public."User" u ON u."id" = e."userId" AND u."tenantId" = e."tenantId"
      WHERE e."tenantId" = ${tenantId}::uuid
      ORDER BY e."occurredAt" DESC, e."id" DESC LIMIT ${safeLimit}
    `);
    return rows.map((row) => ({ ...row, occurredAt: row.occurredAt.toISOString() }));
  }

  async platformOverview(period = "30D") {
    const days = daysFor(period);
    const start = since(days);
    const sevenDaysAgo = since(7);
    const rows = await prisma.$queryRaw<Array<Record<string, bigint>>>(Prisma.sql`
      SELECT
        COUNT(DISTINCT d."tenantId") FILTER (WHERE d."businessDate" = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date AND d."meaningfulActionCount" > 0) AS "meaningfullyActiveToday",
        COUNT(DISTINCT d."tenantId") FILTER (WHERE d."businessDate" >= ${sevenDaysAgo}::date AND d."meaningfulActionCount" > 0) AS "activeTenants7d",
        COUNT(DISTINCT d."tenantId") FILTER (WHERE d."businessDate" >= ${start}::date AND d."meaningfulActionCount" > 0) AS "activeTenantsPeriod"
      FROM public."TenantUsageDaily" d
    `);
    const attention = await this.attention();
    const base = rows[0] ?? {};
    return {
      period: `${days}D`,
      meaningfullyActiveToday: Number(base.meaningfullyActiveToday ?? 0),
      activeTenants7D: Number(base.activeTenants7d ?? 0),
      activeTenantsPeriod: Number(base.activeTenantsPeriod ?? 0),
      paidInactive7D: attention.filter((x) => x.reasons.includes("PAID_NO_MEANINGFUL_ACTIVITY_7D")).length,
      nearPlanLimit: attention.filter((x) => x.reasons.some((r) => r.endsWith("_QUOTA_NEAR"))).length,
      planLimitReached: attention.filter((x) => x.reasons.some((r) => r.endsWith("_QUOTA_REACHED"))).length
    };
  }

  async platformTenants(period = "30D", filters: { planId?: string; subscriptionStatus?: string; quotaState?: string; search?: string } = {}) {
    const start = since(daysFor(period));
    const search = filters.search?.trim() || null;
    const rows = await prisma.$queryRaw<Array<{
      tenantId: string; businessName: string; planId: string; planCode: string; planName: string; subscriptionStatus: string;
      lastMeaningfulActivityAt: Date | null; activeDays: bigint; activeUsers: bigint; meaningfulActions: bigint; modulesUsed: bigint;
    }>>(Prisma.sql`
      SELECT t."id" AS "tenantId", t."businessName", p."id" AS "planId", p."code" AS "planCode", p."name" AS "planName", s."status"::text AS "subscriptionStatus",
        MAX(d."lastMeaningfulActivityAt") AS "lastMeaningfulActivityAt",
        COUNT(*) FILTER (WHERE d."meaningfulActionCount" > 0) AS "activeDays",
        COALESCE((SELECT COUNT(DISTINCT u."userId") FROM public."TenantUserUsageDaily" u WHERE u."tenantId" = t."id" AND u."businessDate" >= ${start}::date), 0) AS "activeUsers",
        COALESCE(SUM(d."meaningfulActionCount"), 0) AS "meaningfulActions",
        COALESCE((SELECT COUNT(DISTINCT e."moduleCode") FROM public."ProductUsageEvent" e WHERE e."tenantId" = t."id" AND e."occurredAt" >= ${start}), 0) AS "modulesUsed"
      FROM public."Tenant" t
      JOIN public."TenantSubscription" s ON s."tenantId" = t."id"
      JOIN public."SaasPlan" p ON p."id" = s."planId"
      LEFT JOIN public."TenantUsageDaily" d ON d."tenantId" = t."id" AND d."businessDate" >= ${start}::date
      WHERE t."deletedAt" IS NULL
        AND (${filters.planId ?? null}::uuid IS NULL OR p."id" = ${filters.planId ?? null}::uuid)
        AND (${filters.subscriptionStatus ?? null}::text IS NULL OR s."status"::text = ${filters.subscriptionStatus ?? null})
        AND (${search}::text IS NULL OR t."businessName" ILIKE '%' || ${search} || '%' OR p."code" ILIKE '%' || ${search} || '%')
      GROUP BY t."id", t."businessName", p."id", p."code", p."name", s."status"
      ORDER BY MAX(d."lastMeaningfulActivityAt") DESC NULLS LAST, t."businessName" ASC
      LIMIT 500
    `);
    const data = [];
    for (const row of rows) {
      const planUsage = await this.planUsage.current(row.tenantId);
      const quotaMatches = !filters.quotaState || planUsage.quotas.some((q) => q.state === filters.quotaState);
      if (!quotaMatches) continue;
      data.push({
        ...numeric(row),
        lastMeaningfulActivityAt: row.lastMeaningfulActivityAt?.toISOString() ?? null,
        salesUsage: planUsage.quotas.find((q) => q.code === "SALES_ENTRIES") ?? null,
        productionUsage: planUsage.quotas.find((q) => q.code === "PRODUCTION_ENTRIES") ?? null
      });
    }
    return data;
  }

  async platformTenant(tenantId: string, period = "30D") {
    const tenant = await prisma.tenant.findFirst({ where: { id: tenantId, deletedAt: null }, select: { id: true, businessName: true, createdAt: true } });
    if (!tenant) throw new AppError("Tenant not found", 404, "TENANT_NOT_FOUND");
    const [summary, users, activity, trend] = await Promise.all([
      this.tenantSummary(tenantId, period), this.tenantUsers(tenantId, period), this.activity(tenantId, 50), this.trend(tenantId, period)
    ]);
    return { tenant, summary, users, activity, trend, attention: await this.attentionForTenant(tenantId) };
  }

  async attentionForTenant(tenantId: string) {
    const usage = await this.planUsage.current(tenantId);
    const reasons: string[] = [];
    for (const q of usage.quotas) {
      if (q.code === "SALES_ENTRIES" && q.state === "REACHED") reasons.push("SALES_QUOTA_REACHED");
      else if (q.code === "SALES_ENTRIES" && (q.state === "WARNING_80" || q.state === "WARNING_90")) reasons.push("SALES_QUOTA_NEAR");
      if (q.code === "PRODUCTION_ENTRIES" && q.state === "REACHED") reasons.push("PRODUCTION_QUOTA_REACHED");
      else if (q.code === "PRODUCTION_ENTRIES" && (q.state === "WARNING_80" || q.state === "WARNING_90")) reasons.push("PRODUCTION_QUOTA_NEAR");
      if (q.code === "ACTIVE_USERS" && q.limit !== null && q.used / Math.max(q.limit, 1) >= 0.8) reasons.push("USER_LIMIT_NEAR");
      if (q.code === "ACTIVE_PLANTS" && q.limit !== null && q.used / Math.max(q.limit, 1) >= 0.8) reasons.push("PLANT_LIMIT_NEAR");
    }
    const lastRows = await prisma.$queryRaw<Array<{ lastMeaningful: Date | null }>>(Prisma.sql`
      SELECT MAX("lastMeaningfulActivityAt") AS "lastMeaningful" FROM public."TenantUsageDaily" WHERE "tenantId" = ${tenantId}::uuid
    `);
    const sub = await prisma.tenantSubscription.findUnique({ where: { tenantId }, select: { status: true } });
    const last = lastRows[0]?.lastMeaningful;
    if (sub && ["ACTIVE", "GRACE"].includes(sub.status) && (!last || Date.now() - last.getTime() >= 7 * 86400000)) reasons.push("PAID_NO_MEANINGFUL_ACTIVITY_7D");
    return reasons;
  }

  async attention() {
    const tenants = await prisma.tenantSubscription.findMany({ select: { tenantId: true, plan: { select: { code: true } } } });
    const result: Array<{ tenantId: string; planCode: string; reasons: string[] }> = [];
    for (const tenant of tenants) {
      const reasons = await this.attentionForTenant(tenant.tenantId);
      if (reasons.length) result.push({ tenantId: tenant.tenantId, planCode: tenant.plan.code, reasons });
    }
    return result;
  }

  async featureAdoption(period = "30D", planId?: string) {
    const start = since(daysFor(period));
    return prisma.$queryRaw(Prisma.sql`
      SELECT p."id" AS "planId", p."code" AS "planCode", e."moduleCode",
        COUNT(DISTINCT e."tenantId")::int AS "tenantCount"
      FROM public."ProductUsageEvent" e
      JOIN public."TenantSubscription" s ON s."tenantId" = e."tenantId"
      JOIN public."SaasPlan" p ON p."id" = s."planId"
      WHERE e."occurredAt" >= ${start} AND (${planId ?? null}::uuid IS NULL OR p."id" = ${planId ?? null}::uuid)
      GROUP BY p."id", p."code", e."moduleCode" ORDER BY p."code", "tenantCount" DESC
    `);
  }
}
