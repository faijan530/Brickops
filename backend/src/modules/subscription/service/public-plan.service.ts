import { Prisma } from "@prisma/client";
import { config } from "../../../core/config";
import { prisma } from "../../../core/prisma/client";
import { QUOTA_DEFINITIONS, type QuotaCode } from "../../../core/subscription/plan-registry";

type PublicPlanPriceRow = {
  planId: string;
  code: string;
  name: string;
  trialDays: number;
  maxPlants: number | null;
  maxUsers: number | null;
  features: Prisma.JsonValue;
  quotas: Prisma.JsonValue;
  sortOrder: number;
  priceVersionId: string | null;
  version: number | null;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM" | null;
  amount: Prisma.Decimal | null;
  currency: string | null;
  taxBehavior: string | null;
};

function asNumber(value: unknown) { return Number(value ?? 0); }
function quotaRows(value: Prisma.JsonValue) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row) => {
    if (!row || Array.isArray(row) || typeof row !== "object") return [];
    const code = String((row as any).quotaCode ?? "") as QuotaCode;
    const def = QUOTA_DEFINITIONS[code];
    if (!def) return [];
    const limit = (row as any).limitValue === null ? null : Number((row as any).limitValue);
    return [{ code, label: def.label, limit, unit: def.publicDisplayUnit, resetPolicy: String((row as any).resetPolicy), unlimited: limit === null }];
  });
}

export class PublicPlanService {
  async list() {
    const rows = await prisma.$queryRaw<PublicPlanPriceRow[]>(Prisma.sql`
      SELECT p."id" AS "planId", p."code", p."name", p."trialDays", p."maxPlants", p."maxUsers",
             COALESCE(
               (SELECT jsonb_agg(f."label" ORDER BY f."sortOrder" ASC)
                FROM billing."SaasPlanPublicFeature" f
                WHERE f."planId" = p."id"
                  AND f."label" !~* '^[[:space:]]*[0-9]+[[:space:]]+(Sales|Production)[[:space:]]+Entries/month[[:space:]]*$'),
               '[]'::jsonb
             ) AS "features",
             COALESCE(
               (SELECT jsonb_agg(jsonb_build_object(
                 'quotaCode', q."quotaCode", 'limitValue', q."limitValue", 'resetPolicy', q."resetPolicy", 'sortOrder', q."sortOrder"
               ) ORDER BY q."sortOrder" ASC, q."quotaCode" ASC)
                FROM public."SaasPlanQuota" q
                WHERE q."planId" = p."id" AND q."publicVisible" = true),
               '[]'::jsonb
             ) AS "quotas",
             p."sortOrder",
             v."id" AS "priceVersionId", v."version", v."billingCycle", v."amount", v."currency", v."taxBehavior"
      FROM public."SaasPlan" p
      LEFT JOIN billing."SaasPriceVersion" v
        ON v."planId" = p."id"
       AND v."validFrom" <= CURRENT_TIMESTAMP
       AND (v."validTo" IS NULL OR v."validTo" > CURRENT_TIMESTAMP)
      WHERE (
        (${config.ENABLE_FREE_PLAN}::boolean = true AND p."code" = 'FREE' AND p."status" = 'ACTIVE'::public."EntityStatus" AND p."isPublic" = true)
        OR (p."status" = 'ACTIVE'::public."EntityStatus" AND p."isPublic" = true AND p."code" <> 'LEGACY' AND p."code" <> 'FREE')
      )
      ORDER BY p."sortOrder" ASC, p."name" ASC, v."billingCycle" ASC, v."version" DESC
    `);

    const grouped = new Map<string, any>();
    for (const row of rows) {
      const quotas = quotaRows(row.quotas);
      const plan = grouped.get(row.planId) ?? {
        id: row.planId, code: row.code, name: row.name, trialDays: row.trialDays,
        maxPlants: quotas.find((q) => q.code === "ACTIVE_PLANTS")?.limit ?? row.maxPlants,
        maxUsers: quotas.find((q) => q.code === "ACTIVE_USERS")?.limit ?? row.maxUsers,
        features: row.features, quotas, sortOrder: row.sortOrder, isRecommended: row.code === "PRO", prices: [] as Array<Record<string, unknown>>
      };
      if (row.priceVersionId && row.billingCycle && row.amount !== null && !plan.prices.some((price: any) => price.billingCycle === row.billingCycle)) {
        plan.prices.push({ priceVersionId: row.priceVersionId, version: row.version, billingCycle: row.billingCycle, amount: asNumber(row.amount), currency: row.currency ?? "INR", taxBehavior: row.taxBehavior ?? "EXCLUSIVE" });
      }
      grouped.set(row.planId, plan);
    }

    return Array.from(grouped.values()).map((plan) => {
      const monthly = plan.prices.find((price: any) => price.billingCycle === "MONTHLY");
      const yearly = plan.prices.find((price: any) => price.billingCycle === "YEARLY");
      const annualSavingPercent = monthly && yearly && monthly.amount > 0 ? Math.max(0, Math.round((1 - yearly.amount / (monthly.amount * 12)) * 100)) : 0;
      const hasSelfServePrice = Boolean(monthly || yearly);
      const ctaMode = plan.code === "FREE" ? "START_FREE" : plan.code === "ENTERPRISE" || !hasSelfServePrice ? "TALK_TO_SALES" : plan.trialDays > 0 ? "START_TRIAL" : "CHOOSE_PLAN";
      const quotaFeatures = plan.quotas.map((q: any) => q.limit === null ? `Unlimited ${q.label}` : `${q.limit} ${q.label}${q.resetPolicy === "CALENDAR_MONTH" ? "/month" : ""}`);
      return { ...plan, features: [...plan.features, ...quotaFeatures], ctaMode, annualSavingPercent };
    });
  }
}
