import { Prisma } from "@prisma/client";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { PlatformAdminAuditRepository } from "../../platform-admin/repository/platform-admin-audit.repository";
import { SaasPlanRepository } from "../repository/saas-plan.repository";

type AuditMeta = {
  actorId: string;
  reason?: string;
  correlationId?: string;
  ipAddress?: string;
  userAgent?: string;
};

const CANONICAL_PERIOD_QUOTA_CLAIM = /^\s*(?:\d+|unlimited)\s+(sales|production)\s+entries(?:\s*\/\s*month)?\s*$/i;

export function isCanonicalPeriodQuotaPublicClaim(label: string) {
  return CANONICAL_PERIOD_QUOTA_CLAIM.test(label.trim());
}

function normalize(labels: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of labels) {
    const label = raw.trim();
    const key = label.toLocaleLowerCase("en-IN");
    if (!label || seen.has(key)) continue;
    seen.add(key);
    result.push(label);
  }
  return result;
}

export class SaasPlanPublicFeatureService {
  private readonly repository = new SaasPlanRepository();
  private readonly audit = new PlatformAdminAuditRepository();

  async get(planId: string) {
    const plan = await this.repository.findById(planId);
    if (!plan) throw new AppError("Plan not found", 404, "SAAS_PLAN_NOT_FOUND", { userMessage: "This plan could not be found." });
    return { planId, features: await this.repository.publicFeaturesForPlan(planId) };
  }

  async replace(planId: string, labels: string[], meta: AuditMeta) {
    return prisma.$transaction(async (tx) => {
      const plan = await this.repository.findById(planId, tx);
      if (!plan) throw new AppError("Plan not found", 404, "SAAS_PLAN_NOT_FOUND", { userMessage: "This plan could not be found." });
      if (plan.code === "LEGACY") {
        throw new AppError("Legacy migration plan is protected", 409, "LEGACY_PLAN_PROTECTED", {
          userMessage: "The Legacy migration plan is protected and cannot be edited."
        });
      }
      if (plan.code === "FREE" && !config.ENABLE_FREE_PLAN) {
        throw new AppError("Retired FREE plan is protected", 409, "FREE_PLAN_RETIRED", {
          userMessage: "The historical FREE plan is retired and its public catalogue content cannot be changed. Configure public features on paid plans instead."
        });
      }

      const before = await this.repository.publicFeaturesForPlan(planId, tx);
      const features = normalize(labels);
      const managedQuotaClaims = features.filter(isCanonicalPeriodQuotaPublicClaim);
      if (managedQuotaClaims.length) {
        throw new AppError("Sales and Production quota claims are managed by Plan Policy", 422, "SAAS_PLAN_PUBLIC_QUOTA_CLAIM_MANAGED", {
          userMessage: "Sales and Production entry limits are managed from Plan Policy. Remove numerical/unlimited quota labels from Public Features and update the canonical quota there instead."
        });
      }

      await this.repository.replacePublicFeatures(planId, features, tx);

      await this.audit.create({
        platformAdminId: meta.actorId,
        action: "SAAS_PLAN_PUBLIC_FEATURES_UPDATED",
        entityType: "saas_plan",
        entityId: planId,
        oldValue: { publicFeatures: before } as Prisma.InputJsonValue,
        newValue: { publicFeatures: features } as Prisma.InputJsonValue,
        reason: meta.reason,
        correlationId: meta.correlationId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent
      }, tx);

      return { planId, features };
    });
  }
}
