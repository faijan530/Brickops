import { Prisma, type SubscriptionStatus } from "@prisma/client";
import { config } from "../config";
import { AppError } from "../exceptions/app-error";
import { prisma } from "../prisma/client";
import { isLiveFeatureCode } from "./plan-registry";

const DAY_MS = 24 * 60 * 60 * 1000;

type Db = Prisma.TransactionClient | typeof prisma;
type StatusSource = {
  status: SubscriptionStatus;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  graceEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
};

function featureMap(value: Prisma.JsonValue): Record<string, boolean> {
  if (!value || Array.isArray(value) || typeof value !== "object") return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean"));
}

export function resolveEffectiveSubscriptionStatus(subscription: StatusSource, now = new Date()): SubscriptionStatus {
  if (["SUSPENDED", "CANCELLED", "EXPIRED"].includes(subscription.status)) return subscription.status;
  if (subscription.status === "TRIAL" && subscription.trialEndsAt && now.getTime() >= subscription.trialEndsAt.getTime()) return "EXPIRED";
  if (subscription.cancelAtPeriodEnd && subscription.currentPeriodEnd && now.getTime() >= subscription.currentPeriodEnd.getTime()) return "CANCELLED";
  if (["ACTIVE", "PAST_DUE", "GRACE"].includes(subscription.status) && subscription.currentPeriodEnd && now.getTime() >= subscription.currentPeriodEnd.getTime()) {
    const graceEndsAt = subscription.graceEndsAt ?? new Date(subscription.currentPeriodEnd.getTime() + config.SUBSCRIPTION_GRACE_DAYS * DAY_MS);
    return now.getTime() <= graceEndsAt.getTime() ? "GRACE" : "EXPIRED";
  }
  return subscription.status;
}

export type EffectiveSubscription = Awaited<ReturnType<SubscriptionAccessService["getEffectiveSubscription"]>>;

export class SubscriptionAccessService {
  private db(tx?: Prisma.TransactionClient): Db { return tx ?? prisma; }

  private async gaugeLimit(planId: string, quotaCode: "ACTIVE_PLANTS" | "ACTIVE_USERS", fallback: number | null, tx?: Prisma.TransactionClient) {
    const db = this.db(tx);
    const rows = await db.$queryRaw<Array<{ limitValue: number | null }>>(Prisma.sql`
      SELECT "limitValue" FROM public."SaasPlanQuota"
      WHERE "planId" = ${planId}::uuid AND "quotaCode" = ${quotaCode} AND "measurementType" = 'GAUGE'
      LIMIT 1
    `);
    return rows.length ? rows[0].limitValue : fallback;
  }

  async getEffectiveSubscription(tenantId: string, tx?: Prisma.TransactionClient) {
    const subscription = await this.db(tx).tenantSubscription.findUnique({ where: { tenantId }, include: { plan: true } });
    if (!subscription) {
      throw new AppError("Subscription is not configured for this tenant", 403, "SUBSCRIPTION_REQUIRED", {
        userMessage: "A subscription is required to use this feature. Please choose a plan to continue."
      });
    }
    return { ...subscription, effectiveStatus: resolveEffectiveSubscriptionStatus(subscription), features: featureMap(subscription.plan.features) };
  }

  async assertTenantOperationalAccess(tenantId: string, tx?: Prisma.TransactionClient) {
    if (!config.SUBSCRIPTION_ENFORCEMENT_ENABLED) return this.getEffectiveSubscription(tenantId, tx);
    const subscription = await this.getEffectiveSubscription(tenantId, tx);
    if (["TRIAL", "ACTIVE", "GRACE"].includes(subscription.effectiveStatus)) return subscription;
    if (subscription.effectiveStatus === "SUSPENDED") throw new AppError("Subscription is suspended", 403, "SUBSCRIPTION_SUSPENDED", { userMessage: "Your subscription is suspended. Please update billing or contact support to continue." });
    if (subscription.effectiveStatus === "CANCELLED") throw new AppError("Subscription has ended", 403, "SUBSCRIPTION_CANCELLED", { userMessage: "Your BrickOps subscription has ended. Choose a plan to continue using BrickOps." });
    if (subscription.status === "TRIAL" && subscription.trialEndsAt) throw new AppError("Trial has expired", 403, "SUBSCRIPTION_TRIAL_EXPIRED", { userMessage: "Your BrickOps trial has ended. Activate a paid plan to continue." });
    if (subscription.effectiveStatus === "EXPIRED" && !subscription.trialStartedAt && !subscription.currentPeriodStart) throw new AppError("Payment is required before use", 403, "SUBSCRIPTION_PAYMENT_REQUIRED", { userMessage: "Payment is required to activate this BrickOps plan." });
    throw new AppError("Subscription has expired", 403, "SUBSCRIPTION_EXPIRED", { userMessage: "Your subscription has expired. Please renew or choose a plan to continue." });
  }

  async assertFeature(tenantId: string, feature: string, tx?: Prisma.TransactionClient) {
    const subscription = await this.assertTenantOperationalAccess(tenantId, tx);
    if (subscription.plan.code === "LEGACY") return subscription;
    if (!isLiveFeatureCode(feature) || subscription.features[feature] !== true) {
      throw new AppError(`Feature '${feature}' is not included in the current plan`, 403, "PLAN_FEATURE_NOT_AVAILABLE", {
        userMessage: "This feature is not included in your current plan. Please upgrade your plan to access it."
      });
    }
    return subscription;
  }

  async assertPlantLimit(tenantId: string, tx?: Prisma.TransactionClient) {
    const subscription = await this.assertTenantOperationalAccess(tenantId, tx);
    const limit = await this.gaugeLimit(subscription.planId, "ACTIVE_PLANTS", subscription.plan.maxPlants, tx);
    if (limit === null) return subscription;
    const count = await this.db(tx).plant.count({ where: { tenantId, status: "ACTIVE", deletedAt: null } });
    if (count >= limit) throw new AppError(`Plant limit of ${limit} reached for the current plan`, 403, "PLAN_PLANT_LIMIT_REACHED", { userMessage: `Your current plan allows up to ${limit} active plant${limit === 1 ? "" : "s"}. Upgrade your plan to add another plant.` });
    return subscription;
  }

  async assertUserLimit(tenantId: string, tx?: Prisma.TransactionClient) {
    const subscription = await this.assertTenantOperationalAccess(tenantId, tx);
    const limit = await this.gaugeLimit(subscription.planId, "ACTIVE_USERS", subscription.plan.maxUsers, tx);
    if (limit === null) return subscription;
    const count = await this.db(tx).user.count({ where: { tenantId, status: "ACTIVE", deletedAt: null } });
    if (count >= limit) throw new AppError(`User limit of ${limit} reached for the current plan`, 403, "PLAN_USER_LIMIT_REACHED", { userMessage: `Your current plan allows up to ${limit} active user${limit === 1 ? "" : "s"}. Upgrade your plan to add another user.` });
    return subscription;
  }
}
