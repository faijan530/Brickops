import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { FEATURE_DEFINITIONS, isLiveFeatureCode, isQuotaCode, QUOTA_DEFINITIONS, type QuotaCode } from "../../../core/subscription/plan-registry";
import { PlatformAdminAuditRepository } from "../../platform-admin/repository/platform-admin-audit.repository";

type Meta = { actorId: string; reason: string; correlationId?: string; ipAddress?: string; userAgent?: string; confirmActiveSubscribers?: boolean };
type QuotaInput = { quotaCode: string; limitValue: number | null; enforcementEnabled: boolean; publicVisible: boolean; sortOrder?: number };
type RawQuota = { id: string; planId: string; quotaCode: QuotaCode; measurementType: "GAUGE" | "PERIOD_COUNT"; limitValue: number | null; resetPolicy: "NONE" | "CALENDAR_DAY" | "CALENDAR_MONTH"; enforcementEnabled: boolean; publicVisible: boolean; sortOrder: number; createdAt: Date; updatedAt: Date };

function mapFeatures(value: Prisma.JsonValue): Record<string, boolean> {
  if (!value || Array.isArray(value) || typeof value !== "object") return {};
  return Object.fromEntries(Object.entries(value).filter((x): x is [string, boolean] => typeof x[1] === "boolean"));
}

function asAuditJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value ?? null)) as Prisma.InputJsonValue;
}

export class PlanDefinitionService {
  private readonly auditRepo = new PlatformAdminAuditRepository();

  private async plan(planId: string, tx: Prisma.TransactionClient | typeof prisma = prisma) {
    const plan = await tx.saasPlan.findUnique({ where: { id: planId }, include: { _count: { select: { subscriptions: true } } } });
    if (!plan) throw new AppError("Plan not found", 404, "SAAS_PLAN_NOT_FOUND");
    return plan;
  }

  private audit(tx: Prisma.TransactionClient, planId: string, meta: Meta, action: string, oldValue: unknown, newValue: unknown) {
    return this.auditRepo.create({
      platformAdminId: meta.actorId,
      action,
      entityType: "saas_plan",
      entityId: planId,
      oldValue: asAuditJson(oldValue),
      newValue: asAuditJson(newValue),
      reason: meta.reason,
      correlationId: meta.correlationId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent
    }, tx);
  }

  private assertImpactConfirmed(subscriptionCount: number, meta: Meta) {
    if (subscriptionCount > 0 && !meta.confirmActiveSubscribers) {
      throw new AppError("Active subscribers are affected", 409, "PLAN_CHANGE_CONFIRMATION_REQUIRED", {
        userMessage: `This change affects ${subscriptionCount} subscribed tenant${subscriptionCount === 1 ? "" : "s"}. Review the impact and confirm before saving.`,
        subscriptionCount
      });
    }
  }

  async entitlements(planId: string) {
    const plan = await this.plan(planId);
    const stored = mapFeatures(plan.features);
    return {
      planId,
      subscriptionCount: plan._count.subscriptions,
      entitlements: Object.entries(FEATURE_DEFINITIONS).map(([code, definition]) => ({ code, ...definition, enabled: isLiveFeatureCode(code) && stored[code] === true })),
      unknownStoredKeys: Object.keys(stored).filter((code) => !isLiveFeatureCode(code))
    };
  }

  async replaceEntitlements(planId: string, features: Record<string, boolean>, meta: Meta) {
    const unknown = Object.keys(features).filter((code) => !isLiveFeatureCode(code));
    if (unknown.length) throw new AppError(`Unknown or non-live feature codes: ${unknown.join(", ")}`, 422, "PLAN_FEATURE_CODE_INVALID");
    return prisma.$transaction(async (tx) => {
      const plan = await this.plan(planId, tx);
      this.assertImpactConfirmed(plan._count.subscriptions, meta);
      const before = mapFeatures(plan.features);
      const normalized = Object.fromEntries(Object.keys(FEATURE_DEFINITIONS).filter(isLiveFeatureCode).map((code) => [code, features[code] === true]));
      const updated = await tx.saasPlan.update({ where: { id: planId }, data: { features: normalized } });
      await this.audit(tx, planId, meta, "SAAS_PLAN_ENTITLEMENTS_UPDATED", before, normalized);
      return { planId, subscriptionCount: plan._count.subscriptions, features: mapFeatures(updated.features) };
    });
  }

  async quotas(planId: string) {
    const plan = await this.plan(planId);
    const rows = await prisma.$queryRaw<RawQuota[]>(Prisma.sql`SELECT * FROM public."SaasPlanQuota" WHERE "planId" = ${planId}::uuid ORDER BY "sortOrder", "quotaCode"`);
    return { planId, subscriptionCount: plan._count.subscriptions, quotas: rows.map((row) => ({ ...row, definition: QUOTA_DEFINITIONS[row.quotaCode] ?? null })) };
  }

  async replaceQuotas(planId: string, quotas: QuotaInput[], meta: Meta) {
    const seen = new Set<string>();
    for (const quota of quotas) {
      if (!isQuotaCode(quota.quotaCode)) throw new AppError(`Unknown quota code ${quota.quotaCode}`, 422, "PLAN_QUOTA_CODE_INVALID");
      if (seen.has(quota.quotaCode)) throw new AppError(`Duplicate quota code ${quota.quotaCode}`, 422, "PLAN_QUOTA_DUPLICATE");
      seen.add(quota.quotaCode);
      if (quota.limitValue !== null && (!Number.isInteger(quota.limitValue) || quota.limitValue < 0)) throw new AppError("Quota limit must be a non-negative integer or null", 422, "PLAN_QUOTA_LIMIT_INVALID");
      if (quota.publicVisible && quota.limitValue !== null && !quota.enforcementEnabled) throw new AppError("A public numerical quota must be enforced", 422, "PLAN_PUBLIC_QUOTA_NOT_ENFORCED");
    }

    return prisma.$transaction(async (tx) => {
      const plan = await this.plan(planId, tx);
      this.assertImpactConfirmed(plan._count.subscriptions, meta);
      const before = await tx.$queryRaw<RawQuota[]>(Prisma.sql`SELECT * FROM public."SaasPlanQuota" WHERE "planId" = ${planId}::uuid ORDER BY "sortOrder", "quotaCode"`);
      for (let index = 0; index < quotas.length; index += 1) {
        const q = quotas[index];
        const def = QUOTA_DEFINITIONS[q.quotaCode as QuotaCode];
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO public."SaasPlanQuota" ("id", "planId", "quotaCode", "measurementType", "limitValue", "resetPolicy", "enforcementEnabled", "publicVisible", "sortOrder", "createdAt", "updatedAt")
          VALUES (md5(${planId} || ':' || ${q.quotaCode})::uuid, ${planId}::uuid, ${q.quotaCode}, ${def.measurementType}, ${q.limitValue}, ${def.resetPolicy}, ${q.enforcementEnabled}, ${q.publicVisible}, ${q.sortOrder ?? (index + 1) * 10}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          ON CONFLICT ("planId", "quotaCode") DO UPDATE SET "measurementType"=EXCLUDED."measurementType", "limitValue"=EXCLUDED."limitValue", "resetPolicy"=EXCLUDED."resetPolicy", "enforcementEnabled"=EXCLUDED."enforcementEnabled", "publicVisible"=EXCLUDED."publicVisible", "sortOrder"=EXCLUDED."sortOrder", "updatedAt"=CURRENT_TIMESTAMP
        `);
      }
      if (quotas.length) {
        await tx.$executeRaw(Prisma.sql`DELETE FROM public."SaasPlanQuota" WHERE "planId"=${planId}::uuid AND "quotaCode" NOT IN (${Prisma.join(quotas.map((q) => q.quotaCode))})`);
      } else {
        await tx.$executeRaw(Prisma.sql`DELETE FROM public."SaasPlanQuota" WHERE "planId"=${planId}::uuid`);
      }
      const after = await tx.$queryRaw<RawQuota[]>(Prisma.sql`SELECT * FROM public."SaasPlanQuota" WHERE "planId"=${planId}::uuid ORDER BY "sortOrder", "quotaCode"`);
      await this.audit(tx, planId, meta, "SAAS_PLAN_QUOTAS_UPDATED", before, after);
      return { planId, subscriptionCount: plan._count.subscriptions, quotas: after };
    });
  }

  async publishValidation(planId: string) {
    const plan = await this.plan(planId);
    const featureState = mapFeatures(plan.features);
    const unknownFeatureKeys = Object.keys(featureState).filter((code) => !isLiveFeatureCode(code));
    const quotaState = await this.quotas(planId);
    const errors: string[] = [];
    if (unknownFeatureKeys.length) errors.push(`Unknown/non-live feature keys: ${unknownFeatureKeys.join(", ")}`);
    for (const q of quotaState.quotas) {
      if (!isQuotaCode(q.quotaCode)) errors.push(`Unknown quota code: ${q.quotaCode}`);
      if (q.publicVisible && q.limitValue !== null && !q.enforcementEnabled) errors.push(`${q.quotaCode}: public numerical quota is not enforced`);
      const required = QUOTA_DEFINITIONS[q.quotaCode]?.requiredFeature;
      if (required && featureState[required] !== true && q.publicVisible) errors.push(`${q.quotaCode}: requires feature ${required}`);
    }
    if (plan.isPublic && quotaState.quotas.length === 0) errors.push("Public plan has no canonical quota configuration");
    return { valid: errors.length === 0, errors, subscriptionCount: plan._count.subscriptions };
  }

  async publicPreview(planId: string) {
    const plan = await this.plan(planId);
    const quotaState = await this.quotas(planId);
    const features = Object.entries(mapFeatures(plan.features)).filter(([code, enabled]) => enabled && isLiveFeatureCode(code)).map(([code]) => ({ code, label: FEATURE_DEFINITIONS[code as keyof typeof FEATURE_DEFINITIONS].publicLabel }));
    return { id: plan.id, code: plan.code, name: plan.name, trialDays: plan.trialDays, features, quotas: quotaState.quotas.filter((q) => q.publicVisible).map((q) => ({ code: q.quotaCode, label: QUOTA_DEFINITIONS[q.quotaCode].label, limit: q.limitValue, unit: QUOTA_DEFINITIONS[q.quotaCode].publicDisplayUnit, resetPolicy: q.resetPolicy })) };
  }

  async runtime() {
    const rows = await prisma.$queryRaw<Array<{ meteringEnabled: boolean; periodQuotaEnforcementEnabled: boolean; analyticsEnabled: boolean; tenantUsagePageEnabled: boolean; updatedAt: Date }>>(Prisma.sql`SELECT "meteringEnabled", "periodQuotaEnforcementEnabled", "analyticsEnabled", "tenantUsagePageEnabled", "updatedAt" FROM public."PlanUsageRuntimeConfig" WHERE "id"='GLOBAL'`);
    return rows[0];
  }

  async updateRuntime(input: Partial<{ meteringEnabled: boolean; periodQuotaEnforcementEnabled: boolean; analyticsEnabled: boolean; tenantUsagePageEnabled: boolean }> & Meta) {
    return prisma.$transaction(async (tx) => {
      const beforeRows = await tx.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`SELECT * FROM public."PlanUsageRuntimeConfig" WHERE "id"='GLOBAL' FOR UPDATE`);
      const before = beforeRows[0] ?? {};
      const next = {
        meteringEnabled: input.meteringEnabled ?? Boolean(before.meteringEnabled),
        periodQuotaEnforcementEnabled: input.periodQuotaEnforcementEnabled ?? Boolean(before.periodQuotaEnforcementEnabled),
        analyticsEnabled: input.analyticsEnabled ?? Boolean(before.analyticsEnabled),
        tenantUsagePageEnabled: input.tenantUsagePageEnabled ?? Boolean(before.tenantUsagePageEnabled)
      };
      await tx.$executeRaw(Prisma.sql`UPDATE public."PlanUsageRuntimeConfig" SET "meteringEnabled"=${next.meteringEnabled}, "periodQuotaEnforcementEnabled"=${next.periodQuotaEnforcementEnabled}, "analyticsEnabled"=${next.analyticsEnabled}, "tenantUsagePageEnabled"=${next.tenantUsagePageEnabled}, "updatedAt"=CURRENT_TIMESTAMP WHERE "id"='GLOBAL'`);
      await this.auditRepo.create({ platformAdminId: input.actorId, action: "PLAN_USAGE_RUNTIME_UPDATED", entityType: "plan_usage_runtime", entityId: "GLOBAL", oldValue: asAuditJson(before), newValue: asAuditJson(next), reason: input.reason, correlationId: input.correlationId, ipAddress: input.ipAddress, userAgent: input.userAgent }, tx);
      return next;
    });
  }
}
