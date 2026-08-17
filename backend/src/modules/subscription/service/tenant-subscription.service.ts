import { prisma } from "../../../core/prisma/client";
import { SubscriptionAccessService } from "../../../core/subscription/subscription-access.service";

export class TenantSubscriptionService {
  private readonly access = new SubscriptionAccessService();

  async current(tenantId: string) {
    const subscription = await this.access.getEffectiveSubscription(tenantId);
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
      }
    };
  }

  publicPlans() {
    return prisma.saasPlan.findMany({
      where: { status: "ACTIVE", isPublic: true },
      select: {
        id: true,
        code: true,
        name: true,
        billingCycle: true,
        price: true,
        currency: true,
        trialDays: true,
        maxPlants: true,
        maxUsers: true,
        features: true,
        sortOrder: true
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    }).then((rows) => rows.map((row) => ({ ...row, price: Number(row.price) })));
  }
}
