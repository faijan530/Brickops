import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { SubscriptionAccessService } from "../../../core/subscription/subscription-access.service";
import { BillingService } from "../../billing/service/billing.service";

type PendingChangeRow = {
  id: string;
  changeType: string;
  status: string;
  effectiveAt: Date | null;
  requestedEffectiveAt: Date | null;
  toPriceVersionId: string | null;
  toPlanId: string;
  toPlanCode: string;
  toPlanName: string;
};

export class TenantSubscriptionService {
  private readonly access = new SubscriptionAccessService();
  private readonly billing = new BillingService();

  async current(tenantId: string) {
    const subscription = await this.access.getEffectiveSubscription(tenantId);
    const pendingRows = await prisma.$queryRaw<PendingChangeRow[]>(Prisma.sql`
      SELECT cr."id", cr."changeType", cr."status", cr."effectiveAt", cr."requestedEffectiveAt",
             cr."toPriceVersionId", cr."toPlanId", p."code" AS "toPlanCode", p."name" AS "toPlanName"
      FROM billing."SubscriptionChangeRequest" cr
      JOIN public."SaasPlan" p ON p."id" = cr."toPlanId"
      WHERE cr."tenantId" = ${tenantId}::uuid
        AND cr."status" IN ('PENDING','PROVIDER_PENDING','AWAITING_AUTH','SCHEDULED')
      ORDER BY cr."createdAt" DESC LIMIT 1
    `);
    const pending = pendingRows[0] ?? null;

    return {
      id: subscription.id,
      status: subscription.status,
      effectiveStatus: subscription.effectiveStatus,
      trialEndsAt: subscription.trialEndsAt,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      graceEndsAt: subscription.graceEndsAt,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      plan: {
        id: subscription.plan.id,
        code: subscription.plan.code,
        name: subscription.plan.name,
        billingCycle: subscription.plan.billingCycle,
        price: Number(subscription.plan.price),
        currency: subscription.plan.currency,
        maxPlants: subscription.plan.maxPlants,
        maxUsers: subscription.plan.maxUsers,
        features: subscription.features
      },
      pendingChange: pending ? {
        id: pending.id,
        changeType: pending.changeType,
        status: pending.status,
        effectiveAt: pending.effectiveAt ?? pending.requestedEffectiveAt,
        toPriceVersionId: pending.toPriceVersionId,
        targetPlan: {
          id: pending.toPlanId,
          code: pending.toPlanCode,
          name: pending.toPlanName
        }
      } : null
    };
  }

  publicPlans() {
    return this.billing.publicPlans();
  }
}
