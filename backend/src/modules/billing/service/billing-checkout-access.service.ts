import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { resolveEffectiveSubscriptionStatus } from "../../../core/subscription/subscription-access.service";

/**
 * Central gate for starting a fresh provider checkout.
 * Trial/expired/cancelled tenants may buy a plan; healthy paid subscriptions
 * must use the plan-change flow and payment-recovery states must recover first.
 */
export class BillingCheckoutAccessService {
  async assertDirectCheckoutAllowed(tenantId: string, requestedPlanCode: string) {
    const subscription = await prisma.tenantSubscription.findUnique({
      where: { tenantId },
      include: { plan: true }
    });
    if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");

    const normalizedRequestedPlan = requestedPlanCode.trim().toUpperCase();
    if (normalizedRequestedPlan === "FREE" || normalizedRequestedPlan === "LEGACY") {
      throw new AppError("Selected plan is not available for checkout", 422, "BILLING_PLAN_NOT_SELF_SERVE", {
        userMessage: "Please choose one of the current BrickOps paid plans."
      });
    }

    const effectiveStatus = resolveEffectiveSubscriptionStatus(subscription);
    if (["PAST_DUE", "GRACE", "SUSPENDED"].includes(effectiveStatus)) {
      throw new AppError("Payment recovery is required before starting another checkout", 409, "BILLING_PAYMENT_RECOVERY_REQUIRED", {
        userMessage: "Fix the current subscription payment from Subscription & Billing before starting another checkout."
      });
    }

    if (["TRIAL", "EXPIRED", "CANCELLED"].includes(effectiveStatus) || subscription.plan.code === "FREE") {
      return subscription;
    }

    throw new AppError("Existing paid subscriptions must use the plan-change flow", 409, "BILLING_PLAN_CHANGE_REQUIRED", {
      userMessage: "You already have an active paid BrickOps subscription. Change plans from Subscription & Billing instead of creating another subscription."
    });
  }
}
