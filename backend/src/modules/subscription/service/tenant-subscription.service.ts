import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { SubscriptionAccessService } from "../../../core/subscription/subscription-access.service";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import { PublicPlanService } from "./public-plan.service";

type PendingChangeRow = { id: string; changeType: string; status: string; effectiveAt: Date | null; requestedEffectiveAt: Date | null; toPriceVersionId: string | null; toPlanId: string; toPlanCode: string; toPlanName: string };
type ProviderSummaryRow = {
  provider: string;
  status: string;
  paymentMethodFamily: string | null;
  currentStart: Date | null;
  currentEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  updatedAt: Date;
  priceVersionId: string;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
  amount: Prisma.Decimal;
  currency: string;
};

function subscriptionRiskMessage(status: string) {
  switch (status) {
    case "PAST_DUE":
    case "PAYMENT_PENDING":
      return "Subscription payment needs attention. Review billing to avoid service interruption.";
    case "GRACE":
      return "The subscription is in its grace period. Review billing before access is restricted.";
    case "SUSPENDED":
      return "The BrickOps subscription is suspended. Review billing or contact support.";
    case "EXPIRED":
      return "The BrickOps subscription has expired. Renew to restore full access.";
    case "PAYMENT_HALTED":
      return "The payment provider has halted subscription collection. Review billing immediately.";
    default:
      return "The BrickOps subscription needs attention. Review billing status.";
  }
}

export class TenantSubscriptionService {
  private readonly access = new SubscriptionAccessService();
  private readonly publicPlanService = new PublicPlanService();

  async current(tenantId: string) {
    const subscription = await this.access.getEffectiveSubscription(tenantId);
    const [pendingRows, providerRows] = await Promise.all([
      prisma.$queryRaw<PendingChangeRow[]>(Prisma.sql`
        SELECT cr."id", cr."changeType", cr."status", cr."effectiveAt", cr."requestedEffectiveAt", cr."toPriceVersionId", cr."toPlanId", p."code" AS "toPlanCode", p."name" AS "toPlanName"
        FROM billing."SubscriptionChangeRequest" cr JOIN public."SaasPlan" p ON p."id" = cr."toPlanId"
        WHERE cr."tenantId" = ${tenantId}::uuid AND cr."status" IN ('PENDING','PROVIDER_PENDING','AWAITING_AUTH','SCHEDULED')
        ORDER BY cr."createdAt" DESC LIMIT 1
      `),
      prisma.$queryRaw<ProviderSummaryRow[]>(Prisma.sql`
        SELECT ps."provider", ps."status", ps."paymentMethodFamily", ps."currentStart", ps."currentEnd",
               ps."cancelAtPeriodEnd", ps."updatedAt", ps."priceVersionId",
               pv."billingCycle", pv."amount", pv."currency"
        FROM billing."ProviderSubscription" ps
        JOIN billing."SaasPriceVersion" pv ON pv."id" = ps."priceVersionId"
        WHERE ps."tenantId" = ${tenantId}::uuid AND ps."subscriptionId" = ${subscription.id}::uuid
        ORDER BY ps."updatedAt" DESC LIMIT 1
      `)
    ]);
    const pending = pendingRows[0] ?? null;
    const provider = providerRows[0] ?? null;
    const providerStatus = provider?.status?.toUpperCase() ?? null;
    const effectiveStatus = String(subscription.effectiveStatus ?? subscription.status).toUpperCase();
    const riskStatus = ["PAST_DUE", "GRACE", "SUSPENDED", "EXPIRED"].includes(effectiveStatus)
      ? effectiveStatus
      : providerStatus === "HALTED"
        ? "PAYMENT_HALTED"
        : providerStatus === "PENDING"
          ? "PAYMENT_PENDING"
          : null;

    if (riskStatus) {
      await businessNotificationHooks.subscriptionRisk({
        tenantId,
        eventId: `${subscription.id}:${riskStatus}`,
        status: riskStatus,
        message: subscriptionRiskMessage(riskStatus)
      });
    }


    return {
      id: subscription.id,
      status: subscription.status,
      effectiveStatus: subscription.effectiveStatus,
      trialStartedAt: subscription.trialStartedAt,
      trialEndsAt: subscription.trialEndsAt,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      graceEndsAt: subscription.graceEndsAt,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      plan: {
        id: subscription.plan.id,
        code: subscription.plan.code,
        name: subscription.plan.name,
        trialDays: subscription.plan.trialDays,
        billingCycle: provider?.billingCycle ?? subscription.plan.billingCycle,
        price: provider ? Number(provider.amount) : Number(subscription.plan.price),
        currency: provider?.currency ?? subscription.plan.currency,
        priceVersionId: provider?.priceVersionId ?? null,
        maxPlants: subscription.plan.maxPlants,
        maxUsers: subscription.plan.maxUsers,
        features: subscription.features
      },
      billingProvider: provider ? {
        provider: provider.provider,
        status: provider.status,
        paymentMethodFamily: provider.paymentMethodFamily,
        currentStart: provider.currentStart,
        currentEnd: provider.currentEnd,
        cancelAtPeriodEnd: provider.cancelAtPeriodEnd,
        lastCheckedAt: provider.updatedAt
      } : null,
      paymentRecoveryRequired: providerStatus === "PENDING" || providerStatus === "HALTED",
      pendingChange: pending ? {
        id: pending.id,
        changeType: pending.changeType,
        status: pending.status,
        effectiveAt: pending.effectiveAt ?? pending.requestedEffectiveAt,
        toPriceVersionId: pending.toPriceVersionId,
        targetPlan: { id: pending.toPlanId, code: pending.toPlanCode, name: pending.toPlanName }
      } : null
    };
  }

  publicPlans() { return this.publicPlanService.list(); }
}
