import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { canonicalFeatureList, QUOTA_DEFINITIONS, type QuotaCode } from "../../../core/subscription/plan-registry";
import { resolveEffectiveSubscriptionStatus } from "../../../core/subscription/subscription-access.service";

type QuotaRow = {
  code: QuotaCode;
  measurementType: "GAUGE" | "PERIOD_COUNT";
  limitValue: number | null;
  resetPolicy: "NONE" | "CALENDAR_DAY" | "CALENDAR_MONTH";
  enforcementEnabled: boolean;
  publicVisible: boolean;
  sortOrder: number;
  used: bigint | number;
  periodStart: Date | null;
  periodEnd: Date | null;
};

function featureMap(value: Prisma.JsonValue): Record<string, boolean> {
  if (!value || Array.isArray(value) || typeof value !== "object") return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean"));
}

function quotaState(used: number, limit: number | null) {
  if (limit === null) return "UNLIMITED" as const;
  if (used >= limit) return "REACHED" as const;
  const ratio = limit > 0 ? used / limit : 1;
  if (ratio >= 0.9) return "WARNING_90" as const;
  if (ratio >= 0.8) return "WARNING_80" as const;
  return "NORMAL" as const;
}

export class PlanUsageService {
  async assertTenantUsagePageEnabled() {
    const rows = await prisma.$queryRaw<Array<{ tenantUsagePageEnabled: boolean }>>(Prisma.sql`
      SELECT "tenantUsagePageEnabled" FROM public."PlanUsageRuntimeConfig" WHERE "id"='GLOBAL'
    `);
    if (!rows[0]?.tenantUsagePageEnabled) {
      throw new AppError("Tenant usage page is disabled", 503, "TENANT_USAGE_PAGE_DISABLED", {
        userMessage: "Plan usage is temporarily unavailable. Please try again later."
      });
    }
  }

  async current(tenantId: string, requireTenantPageEnabled = false) {
    if (requireTenantPageEnabled) await this.assertTenantUsagePageEnabled();
    const subscription = await prisma.tenantSubscription.findUnique({
      where: { tenantId },
      include: { plan: true }
    });
    if (!subscription) throw new AppError("Subscription is not configured", 403, "SUBSCRIPTION_REQUIRED");

    const rows = await prisma.$queryRaw<QuotaRow[]>(Prisma.sql`
      SELECT
        q."quotaCode" AS "code",
        q."measurementType",
        q."limitValue",
        q."resetPolicy",
        q."enforcementEnabled",
        q."publicVisible",
        q."sortOrder",
        CASE
          WHEN q."quotaCode" = 'ACTIVE_PLANTS' THEN (SELECT COUNT(*) FROM public."Plant" p WHERE p."tenantId" = ${tenantId}::uuid AND p."status"::text = 'ACTIVE' AND p."deletedAt" IS NULL)
          WHEN q."quotaCode" = 'ACTIVE_USERS' THEN (SELECT COUNT(*) FROM public."User" u WHERE u."tenantId" = ${tenantId}::uuid AND u."status"::text = 'ACTIVE' AND u."deletedAt" IS NULL)
          ELSE COALESCE((
            SELECT SUM(c."units") FROM public."TenantQuotaConsumption" c
            WHERE c."tenantId" = ${tenantId}::uuid
              AND c."quotaCode" = q."quotaCode"
              AND c."periodStart" = CASE q."resetPolicy"
                WHEN 'CALENDAR_DAY' THEN (date_trunc('day', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
                WHEN 'CALENDAR_MONTH' THEN (date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
                ELSE CURRENT_TIMESTAMP
              END
          ), 0)
        END AS "used",
        CASE q."resetPolicy"
          WHEN 'CALENDAR_DAY' THEN (date_trunc('day', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
          WHEN 'CALENDAR_MONTH' THEN (date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
          ELSE NULL
        END AS "periodStart",
        CASE q."resetPolicy"
          WHEN 'CALENDAR_DAY' THEN ((date_trunc('day', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') + interval '1 day') AT TIME ZONE 'Asia/Kolkata')
          WHEN 'CALENDAR_MONTH' THEN ((date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') + interval '1 month') AT TIME ZONE 'Asia/Kolkata')
          ELSE NULL
        END AS "periodEnd"
      FROM public."SaasPlanQuota" q
      WHERE q."planId" = ${subscription.planId}::uuid
      ORDER BY q."sortOrder" ASC, q."quotaCode" ASC
    `);

    const quotas = rows.map((row) => {
      const used = Number(row.used);
      const limit = row.limitValue;
      const remaining = limit === null ? null : Math.max(0, limit - used);
      return {
        code: row.code,
        label: QUOTA_DEFINITIONS[row.code]?.label ?? row.code,
        measurementType: row.measurementType,
        resetPolicy: row.resetPolicy,
        used,
        limit,
        remaining,
        percentage: limit === null ? null : limit === 0 ? 100 : Math.round((used / limit) * 1000) / 10,
        state: quotaState(used, limit),
        enforcementEnabled: row.enforcementEnabled,
        publicVisible: row.publicVisible,
        periodStart: row.periodStart?.toISOString() ?? null,
        periodEnd: row.periodEnd?.toISOString() ?? null,
        resetsAt: row.periodEnd?.toISOString() ?? null
      };
    });

    const effectiveStatus = resolveEffectiveSubscriptionStatus(subscription);
    return {
      plan: { id: subscription.plan.id, code: subscription.plan.code, name: subscription.plan.name },
      subscriptionStatus: effectiveStatus,
      billingCycle: subscription.plan.billingCycle,
      trialEndsAt: subscription.trialEndsAt?.toISOString() ?? null,
      currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
      features: canonicalFeatureList(featureMap(subscription.plan.features)),
      quotas,
      pricingNote: "Your subscription price does not increase automatically based on these usage numbers. They show how much of your plan allowance you have used."
    };
  }
}
