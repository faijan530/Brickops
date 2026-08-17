import { SubscriptionAccessService } from "../../../core/subscription/subscription-access.service";
import { BillingService } from "../../billing/service/billing.service";

export class TenantSubscriptionService {
  private readonly access = new SubscriptionAccessService();
  private readonly billing = new BillingService();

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
    return this.billing.publicPlans();
  }
}
