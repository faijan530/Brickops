import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { getBillingProvider } from "../provider/billing-provider.factory";
import { BillingRepository } from "../repository/billing.repository";

export type PlanChangePreviewInput = {
  planCode: string;
  billingCycle: "MONTHLY" | "YEARLY";
};

type ProviderSubscriptionRow = {
  id: string;
  priceVersionId: string;
  provider: string;
  providerSubscriptionId: string;
  paymentMethodFamily: string | null;
  status: string;
  currentStart: Date | null;
  currentEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

export class BillingChangeService {
  private readonly repository = new BillingRepository();

  async assertDirectCheckoutAllowed(tenantId: string, requestedPlanCode: string) {
    const subscription = await prisma.tenantSubscription.findUnique({
      where: { tenantId },
      include: { plan: true }
    });
    if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");

    if (subscription.plan.code !== "FREE" && subscription.plan.code !== requestedPlanCode) {
      throw new AppError("Existing paid subscriptions must use the plan-change flow", 409, "BILLING_PLAN_CHANGE_REQUIRED", {
        userMessage: "You already have a paid BrickOps subscription. Change plans from Subscription & Billing so the existing recurring mandate is updated safely."
      });
    }
  }

  async preview(tenantId: string, input: PlanChangePreviewInput) {
    const subscription = await prisma.tenantSubscription.findUnique({
      where: { tenantId },
      include: { plan: true }
    });
    if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");

    const targetCycle = input.planCode === "FREE" ? "MONTHLY" : input.billingCycle;
    const targetPrice = await this.repository.findPrice(input.planCode, targetCycle);
    if (!targetPrice) throw new AppError("Selected public price is unavailable", 404, "BILLING_PRICE_NOT_FOUND");
    if (targetPrice.planId === subscription.planId) {
      throw new AppError("Selected plan is already active", 409, "BILLING_PLAN_ALREADY_ACTIVE");
    }

    const targetPlan = await prisma.saasPlan.findUnique({ where: { id: targetPrice.planId } });
    if (!targetPlan || targetPlan.status !== "ACTIVE" || !targetPlan.isPublic) {
      throw new AppError("Selected plan is unavailable", 404, "BILLING_PRICE_NOT_FOUND");
    }

    const providerRows = await prisma.$queryRaw<ProviderSubscriptionRow[]>(Prisma.sql`
      SELECT "id", "priceVersionId", "provider", "providerSubscriptionId", "paymentMethodFamily", "status",
             "currentStart", "currentEnd", "cancelAtPeriodEnd"
      FROM billing."ProviderSubscription"
      WHERE "tenantId" = ${tenantId}::uuid AND "subscriptionId" = ${subscription.id}::uuid
      ORDER BY "createdAt" DESC
      LIMIT 1
    `);
    const providerSubscription = providerRows[0] ?? null;

    const changeType = subscription.plan.code === "FREE"
      ? "UPGRADE"
      : input.planCode === "FREE"
        ? "TO_FREE"
        : targetPlan.sortOrder > subscription.plan.sortOrder
          ? "UPGRADE"
          : "DOWNGRADE";

    const effectiveAt = changeType === "UPGRADE"
      ? new Date()
      : subscription.currentPeriodEnd ?? new Date();

    const provider = providerSubscription ? getBillingProvider() : null;
    const providerReplacementRequired = Boolean(
      providerSubscription && provider && provider.subscriptionUpdateCapability(providerSubscription.paymentMethodFamily) === "REPLACEMENT_AUTH_REQUIRED"
    );

    const currentPriceRows = providerSubscription
      ? await prisma.$queryRaw<Array<{ amount: Prisma.Decimal; currency: string; billingCycle: string }>>(Prisma.sql`
          SELECT "amount", "currency", "billingCycle"
          FROM billing."SaasPriceVersion"
          WHERE "id" = ${providerSubscription.priceVersionId}::uuid
          LIMIT 1
        `)
      : [];
    const currentPrice = currentPriceRows[0] ?? null;

    return {
      current: {
        planId: subscription.planId,
        code: subscription.plan.code,
        name: subscription.plan.name,
        billingCycle: currentPrice?.billingCycle ?? subscription.plan.billingCycle,
        amount: currentPrice ? Number(currentPrice.amount) : Number(subscription.plan.price),
        currency: currentPrice?.currency ?? subscription.plan.currency,
        periodEnd: subscription.currentPeriodEnd,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd
      },
      target: {
        planId: targetPrice.planId,
        priceVersionId: targetPrice.id,
        code: targetPrice.planCode,
        name: targetPrice.planName,
        billingCycle: targetPrice.billingCycle,
        amount: Number(targetPrice.amount),
        currency: targetPrice.currency
      },
      changeType,
      effectiveAt,
      providerReplacementRequired,
      providerUpdateCapability: providerReplacementRequired ? "REPLACEMENT_AUTH_REQUIRED" : providerSubscription ? "IN_PLACE" : "NEW_SUBSCRIPTION",
      commercialAdjustment: changeType === "UPGRADE" && subscription.plan.code !== "FREE"
        ? "PROVIDER_PRORATION_QUOTE_REQUIRED"
        : "NONE_AT_PREVIEW",
      confirmationReady: subscription.plan.code === "FREE",
      nextAction: subscription.plan.code === "FREE"
        ? "STANDARD_CHECKOUT"
        : changeType === "UPGRADE"
          ? "PLAN_CHANGE_CONFIRMATION_REQUIRED"
          : "SCHEDULE_AT_PERIOD_END"
    };
  }
}
