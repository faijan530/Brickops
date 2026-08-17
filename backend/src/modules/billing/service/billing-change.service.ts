import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { getBillingProvider } from "../provider/billing-provider.factory";
import { BillingRepository, type PriceVersionRow } from "../repository/billing.repository";

export type PlanChangePreviewInput = {
  planCode: string;
  billingCycle: "MONTHLY" | "YEARLY";
};

export type PlanChangeConfirmInput = PlanChangePreviewInput & {
  idempotencyKey: string;
};

export type CancellationInput = { idempotencyKey: string };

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

type OpenChangeRow = {
  id: string;
  toPlanId: string;
  toPriceVersionId: string | null;
  changeType: string;
  requestedEffectiveAt: Date | null;
  effectiveAt: Date | null;
  status: string;
  requiresNewMandate: boolean;
  metadata: Record<string, unknown> | null;
};

type OpenRequestResult = {
  id: string;
  replayed: boolean;
  effectiveAt: Date | null;
};

export class BillingChangeService {
  private readonly repository = new BillingRepository();

  async assertDirectCheckoutAllowed(tenantId: string, requestedPlanCode: string) {
    const subscription = await prisma.tenantSubscription.findUnique({ where: { tenantId }, include: { plan: true } });
    if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
    if (subscription.plan.code !== "FREE" && subscription.plan.code !== requestedPlanCode) {
      throw new AppError("Existing paid subscriptions must use the plan-change flow", 409, "BILLING_PLAN_CHANGE_REQUIRED", {
        userMessage: "You already have a paid BrickOps subscription. Change plans from Subscription & Billing so the existing recurring mandate is updated safely."
      });
    }
  }

  async preview(tenantId: string, input: PlanChangePreviewInput) {
    const context = await this.loadContext(tenantId, input);
    const currentPrice = await this.currentPrice(context.providerSubscription);
    const provider = context.providerSubscription ? getBillingProvider() : null;
    const providerReplacementRequired = Boolean(
      context.providerSubscription && provider && provider.subscriptionUpdateCapability(context.providerSubscription.paymentMethodFamily) === "REPLACEMENT_AUTH_REQUIRED"
    );
    const paidPlanChange = context.subscription.plan.code !== "FREE" && (context.changeType === "UPGRADE" || context.changeType === "DOWNGRADE");

    return {
      current: {
        planId: context.subscription.planId,
        code: context.subscription.plan.code,
        name: context.subscription.plan.name,
        billingCycle: currentPrice?.billingCycle ?? context.subscription.plan.billingCycle,
        amount: currentPrice ? Number(currentPrice.amount) : Number(context.subscription.plan.price),
        currency: currentPrice?.currency ?? context.subscription.plan.currency,
        periodEnd: context.subscription.currentPeriodEnd,
        cancelAtPeriodEnd: context.subscription.cancelAtPeriodEnd
      },
      target: {
        planId: context.targetPrice.planId,
        priceVersionId: context.targetPrice.id,
        code: context.targetPrice.planCode,
        name: context.targetPrice.planName,
        billingCycle: context.targetPrice.billingCycle,
        amount: Number(context.targetPrice.amount),
        currency: context.targetPrice.currency
      },
      changeType: context.changeType,
      effectiveAt: paidPlanChange ? context.subscription.currentPeriodEnd : context.effectiveAt,
      providerReplacementRequired,
      providerUpdateCapability: providerReplacementRequired ? "REPLACEMENT_AUTH_REQUIRED" : context.providerSubscription ? "IN_PLACE" : "NEW_SUBSCRIPTION",
      commercialAdjustment: paidPlanChange ? "NONE_AT_CYCLE_END" : "NONE_AT_PREVIEW",
      confirmationReady: context.subscription.plan.code === "FREE" || (paidPlanChange && !providerReplacementRequired),
      nextAction: context.subscription.plan.code === "FREE"
        ? "STANDARD_CHECKOUT"
        : context.changeType === "TO_FREE"
          ? "CANCELLATION_FLOW_REQUIRED"
          : providerReplacementRequired
            ? "REPLACEMENT_AUTHORIZATION_REQUIRED"
            : "SCHEDULE_AT_PERIOD_END"
    };
  }

  async confirm(tenantId: string, input: PlanChangeConfirmInput) {
    const context = await this.loadContext(tenantId, input);
    if (context.subscription.plan.code === "FREE") {
      throw new AppError("FREE upgrades use the normal paid checkout", 409, "BILLING_STANDARD_CHECKOUT_REQUIRED", {
        userMessage: "Continue with secure checkout to upgrade your FREE BrickOps account."
      });
    }
    if (context.changeType === "TO_FREE") {
      throw new AppError("Paid to FREE uses the cancellation flow", 409, "BILLING_CANCEL_FLOW_REQUIRED", {
        userMessage: "Use the cancel-to-FREE flow so your paid access stays active until the end of the current period."
      });
    }

    const mapping = context.providerSubscription;
    if (!mapping) throw new AppError("Provider subscription is missing", 409, "BILLING_PROVIDER_SUBSCRIPTION_NOT_FOUND");
    const provider = getBillingProvider();
    if (mapping.provider !== provider.name) throw new AppError("Payment provider mismatch", 409, "BILLING_PROVIDER_REFERENCE_MISMATCH");
    if (provider.subscriptionUpdateCapability(mapping.paymentMethodFamily) === "REPLACEMENT_AUTH_REQUIRED") {
      throw new AppError("A new payment authorization is required for this plan change", 409, "BILLING_REPLACEMENT_AUTH_REQUIRED", {
        userMessage: "Razorpay does not allow this UPI/eMandate subscription to be changed in place. A replacement authorization is required; your current plan remains unchanged."
      });
    }
    if (!context.subscription.currentPeriodEnd) throw new AppError("Current billing period is missing", 409, "BILLING_PERIOD_MISSING");

    const openRequest = await this.createOpenChangeRequest(tenantId, context, input.idempotencyKey);
    if (openRequest.replayed) return this.scheduledResult(openRequest.id, openRequest.effectiveAt ?? context.subscription.currentPeriodEnd, context);

    const requestId = openRequest.id;
    const targetProviderPlanId = await provider.ensurePrice({
      priceVersionId: context.targetPrice.id,
      planCode: context.targetPrice.planCode,
      planName: context.targetPrice.planName,
      billingCycle: context.targetPrice.billingCycle,
      amountMinor: Math.round(providerChargeAmount(Number(context.targetPrice.amount)) * 100),
      currency: context.targetPrice.currency,
      providerPlanId: context.targetPrice.provider === provider.name ? context.targetPrice.providerPlanId : null
    });

    await prisma.$executeRaw(Prisma.sql`
      UPDATE billing."SaasPriceVersion"
      SET "provider" = COALESCE("provider", ${provider.name}), "providerPlanId" = COALESCE("providerPlanId", ${targetProviderPlanId})
      WHERE "id" = ${context.targetPrice.id}::uuid
    `);

    let providerResult;
    try {
      providerResult = await provider.updateSubscriptionPlan(mapping.providerSubscriptionId, targetProviderPlanId, "cycle_end");
    } catch (error) {
      await this.failProviderPendingRequest(requestId, error);
      throw error;
    }

    const effectiveAt = providerResult.changeScheduledAt ?? context.subscription.currentPeriodEnd;
    try {
      await prisma.$transaction(async (tx) => {
        const changed = await tx.$executeRaw(Prisma.sql`
          UPDATE billing."SubscriptionChangeRequest"
          SET "status" = 'SCHEDULED', "effectiveAt" = ${effectiveAt},
              "metadata" = COALESCE("metadata", '{}'::jsonb) || CAST(${JSON.stringify({
                provider: provider.name,
                providerSubscriptionId: mapping.providerSubscriptionId,
                targetProviderPlanId,
                hasScheduledChanges: providerResult.hasScheduledChanges
              })} AS jsonb), "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = ${requestId}::uuid AND "status" = 'PROVIDER_PENDING'
        `);
        if (changed === 0) throw new AppError("Plan change request state changed during provider update", 409, "BILLING_CHANGE_STATE_CONFLICT");
        await tx.$executeRaw(Prisma.sql`
          UPDATE billing."ProviderSubscription"
          SET "metadata" = COALESCE("metadata", '{}'::jsonb) || CAST(${JSON.stringify({
            pendingChangeRequestId: requestId,
            pendingTargetPriceVersionId: context.targetPrice.id,
            pendingTargetProviderPlanId: targetProviderPlanId,
            pendingChangeEffectiveAt: effectiveAt.toISOString(),
            pendingChangeType: context.changeType
          })} AS jsonb), "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = ${mapping.id}::uuid AND "provider" = ${provider.name}
        `);
        await tx.subscriptionEvent.create({
          data: {
            tenantId,
            subscriptionId: context.subscription.id,
            eventType: "PLAN_CHANGE_SCHEDULED",
            previousStatus: context.subscription.status,
            newStatus: context.subscription.status,
            reason: `Self-serve ${context.changeType.toLowerCase()} scheduled for billing-period end`,
            idempotencyKey: `plan-change-scheduled-${requestId}`,
            metadata: {
              changeRequestId: requestId,
              changeType: context.changeType,
              fromPlanId: context.subscription.planId,
              toPlanId: context.targetPrice.planId,
              toPriceVersionId: context.targetPrice.id,
              effectiveAt: effectiveAt.toISOString(),
              provider: provider.name,
              providerSubscriptionId: mapping.providerSubscriptionId
            }
          }
        });
      });
    } catch (error) {
      throw new AppError("Provider accepted the plan change but BrickOps reconciliation is pending", 503, "BILLING_CHANGE_RECONCILIATION_PENDING", {
        userMessage: "Your plan change has reached the payment provider but confirmation is still syncing. Do not create another subscription; refresh Subscription & Billing."
      });
    }

    return this.scheduledResult(requestId, effectiveAt, context);
  }

  async cancelScheduledPlanChange(tenantId: string) {
    const context = await this.activeProviderContext(tenantId);
    const rows = await prisma.$queryRaw<OpenChangeRow[]>(Prisma.sql`
      SELECT "id", "toPlanId", "toPriceVersionId", "changeType", "requestedEffectiveAt", "effectiveAt", "status", "requiresNewMandate", "metadata"
      FROM billing."SubscriptionChangeRequest"
      WHERE "tenantId" = ${tenantId}::uuid AND "subscriptionId" = ${context.subscription.id}::uuid
        AND "status" = 'SCHEDULED' AND "changeType" IN ('UPGRADE','DOWNGRADE')
      ORDER BY "createdAt" DESC LIMIT 1
    `);
    const change = rows[0];
    if (!change) throw new AppError("No scheduled plan change found", 404, "BILLING_SCHEDULED_CHANGE_NOT_FOUND");
    if (!context.mapping) throw new AppError("Provider subscription is missing", 409, "BILLING_PROVIDER_SUBSCRIPTION_NOT_FOUND");

    const provider = getBillingProvider();
    if (context.mapping.provider !== provider.name) throw new AppError("Payment provider mismatch", 409, "BILLING_PROVIDER_REFERENCE_MISMATCH");
    await provider.cancelScheduledUpdate(context.mapping.providerSubscriptionId);

    await prisma.$transaction(async (tx) => {
      const changed = await tx.$executeRaw(Prisma.sql`
        UPDATE billing."SubscriptionChangeRequest"
        SET "status" = 'CANCELLED', "completedAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${change.id}::uuid AND "status" = 'SCHEDULED'
      `);
      if (changed === 0) throw new AppError("Scheduled plan change was already processed", 409, "BILLING_CHANGE_ALREADY_PROCESSED");
      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."ProviderSubscription"
        SET "metadata" = COALESCE("metadata", '{}'::jsonb)
          - 'pendingChangeRequestId' - 'pendingTargetPriceVersionId' - 'pendingTargetProviderPlanId' - 'pendingChangeEffectiveAt' - 'pendingChangeType',
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${context.mapping!.id}::uuid AND "provider" = ${provider.name}
      `);
      await tx.subscriptionEvent.create({
        data: {
          tenantId,
          subscriptionId: context.subscription.id,
          eventType: "PLAN_CHANGE_CANCELLED",
          previousStatus: context.subscription.status,
          newStatus: context.subscription.status,
          reason: "Scheduled self-serve plan change cancelled before taking effect",
          idempotencyKey: `plan-change-cancelled-${change.id}`,
          metadata: { changeRequestId: change.id, changeType: change.changeType, provider: provider.name }
        }
      });
    });
    return { changeRequestId: change.id, status: "CANCELLED" as const, currentPlanRemainsActive: true };
  }

  async scheduleCancellationToFree(tenantId: string, input: CancellationInput) {
    const context = await this.activeProviderContext(tenantId);
    if (context.subscription.plan.code === "FREE") throw new AppError("FREE plan has no paid subscription to cancel", 409, "BILLING_ALREADY_FREE");
    if (!context.mapping) throw new AppError("Provider subscription is missing", 409, "BILLING_PROVIDER_SUBSCRIPTION_NOT_FOUND");
    if (!context.subscription.currentPeriodEnd) throw new AppError("Current billing period is missing", 409, "BILLING_PERIOD_MISSING");

    const freePrice = await this.repository.findPrice("FREE", "MONTHLY");
    if (!freePrice) throw new AppError("FREE plan is unavailable", 503, "BILLING_FREE_PLAN_UNAVAILABLE");
    const provider = getBillingProvider();
    if (context.mapping.provider !== provider.name) throw new AppError("Payment provider mismatch", 409, "BILLING_PROVIDER_REFERENCE_MISMATCH");

    const lockKey = `billing-cancel:${tenantId}`;
    const openRequest = await prisma.$transaction(async (tx): Promise<OpenRequestResult> => {
      await tx.$queryRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`);
      const existing = await tx.$queryRaw<OpenChangeRow[]>(Prisma.sql`
        SELECT "id", "toPlanId", "toPriceVersionId", "changeType", "requestedEffectiveAt", "effectiveAt", "status", "requiresNewMandate", "metadata"
        FROM billing."SubscriptionChangeRequest"
        WHERE "tenantId" = ${tenantId}::uuid AND "subscriptionId" = ${context.subscription.id}::uuid
          AND "status" IN ('PROVIDER_PENDING','SCHEDULED')
        ORDER BY "createdAt" DESC LIMIT 1 FOR UPDATE
      `);
      const open = existing[0];
      if (open) {
        const key = open.metadata && typeof open.metadata.idempotencyKey === "string" ? open.metadata.idempotencyKey : null;
        if (open.changeType === "TO_FREE" && key === input.idempotencyKey) {
          if (open.status === "SCHEDULED") return { id: open.id, replayed: true, effectiveAt: open.effectiveAt ?? open.requestedEffectiveAt };
          throw new AppError("Cancellation request is still being processed", 409, "BILLING_CHANGE_IN_PROGRESS", {
            userMessage: "Your cancellation request is still being processed. Refresh Subscription & Billing before retrying."
          });
        }
        throw new AppError("Another subscription change is already pending", 409, "BILLING_CHANGE_ALREADY_PENDING");
      }
      const id = randomUUID();
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO billing."SubscriptionChangeRequest" (
          "id", "tenantId", "subscriptionId", "fromPlanId", "toPlanId", "fromPriceVersionId", "toPriceVersionId",
          "changeType", "requestedEffectiveAt", "status", "requiresNewMandate", "metadata", "createdAt", "updatedAt"
        ) VALUES (
          ${id}::uuid, ${tenantId}::uuid, ${context.subscription.id}::uuid, ${context.subscription.planId}::uuid, ${freePrice.planId}::uuid,
          ${context.mapping!.priceVersionId}::uuid, ${freePrice.id}::uuid, 'TO_FREE', ${context.subscription.currentPeriodEnd}, 'PROVIDER_PENDING', false,
          CAST(${JSON.stringify({ idempotencyKey: input.idempotencyKey })} AS jsonb), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `);
      return { id, replayed: false, effectiveAt: null };
    });

    if (openRequest.replayed) {
      return {
        changeRequestId: openRequest.id,
        status: "SCHEDULED" as const,
        changeType: "TO_FREE" as const,
        effectiveAt: openRequest.effectiveAt ?? context.subscription.currentPeriodEnd,
        currentPlanRemainsActive: true,
        nextPlanCode: "FREE" as const
      };
    }

    const requestId = openRequest.id;
    try {
      await provider.cancelSubscription(context.mapping.providerSubscriptionId, true);
    } catch (error) {
      await this.failProviderPendingRequest(requestId, error);
      throw error;
    }

    try {
      await prisma.$transaction(async (tx) => {
        const changed = await tx.$executeRaw(Prisma.sql`
          UPDATE billing."SubscriptionChangeRequest"
          SET "status" = 'SCHEDULED', "effectiveAt" = ${context.subscription.currentPeriodEnd},
              "metadata" = COALESCE("metadata", '{}'::jsonb) || CAST(${JSON.stringify({ provider: provider.name, providerSubscriptionId: context.mapping!.providerSubscriptionId })} AS jsonb),
              "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = ${requestId}::uuid AND "status" = 'PROVIDER_PENDING'
        `);
        if (changed === 0) throw new AppError("Cancellation request state changed during provider update", 409, "BILLING_CHANGE_STATE_CONFLICT");
        await tx.tenantSubscription.update({ where: { tenantId }, data: { cancelAtPeriodEnd: true } });
        await tx.$executeRaw(Prisma.sql`
          UPDATE billing."ProviderSubscription"
          SET "cancelAtPeriodEnd" = true,
              "metadata" = COALESCE("metadata", '{}'::jsonb) || CAST(${JSON.stringify({ pendingCancellationChangeRequestId: requestId })} AS jsonb),
              "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = ${context.mapping!.id}::uuid AND "provider" = ${provider.name}
        `);
        await tx.subscriptionEvent.create({
          data: {
            tenantId,
            subscriptionId: context.subscription.id,
            eventType: "CANCELLATION_TO_FREE_SCHEDULED",
            previousStatus: context.subscription.status,
            newStatus: context.subscription.status,
            reason: "Paid subscription will end at current-period boundary and tenant will continue on FREE",
            idempotencyKey: `cancel-to-free-${requestId}`,
            metadata: { changeRequestId: requestId, effectiveAt: context.subscription.currentPeriodEnd!.toISOString(), provider: provider.name }
          }
        });
      });
    } catch (error) {
      throw new AppError("Provider accepted cancellation but BrickOps reconciliation is pending", 503, "BILLING_CHANGE_RECONCILIATION_PENDING", {
        userMessage: "Your cancellation reached the payment provider but BrickOps is still syncing it. Do not create another subscription; refresh Subscription & Billing."
      });
    }

    return {
      changeRequestId: requestId,
      status: "SCHEDULED" as const,
      changeType: "TO_FREE" as const,
      effectiveAt: context.subscription.currentPeriodEnd,
      currentPlanRemainsActive: true,
      nextPlanCode: "FREE" as const
    };
  }

  private scheduledResult(requestId: string, effectiveAt: Date, context: Awaited<ReturnType<BillingChangeService["loadContext"]>>) {
    return {
      changeRequestId: requestId,
      status: "SCHEDULED" as const,
      changeType: context.changeType,
      effectiveAt,
      currentPlanRemainsActive: true,
      target: {
        planId: context.targetPrice.planId,
        code: context.targetPrice.planCode,
        name: context.targetPrice.planName,
        billingCycle: context.targetPrice.billingCycle,
        amount: Number(context.targetPrice.amount),
        currency: context.targetPrice.currency
      }
    };
  }

  private async failProviderPendingRequest(requestId: string, error: unknown) {
    await prisma.$executeRaw(Prisma.sql`
      UPDATE billing."SubscriptionChangeRequest"
      SET "status" = 'FAILED',
          "metadata" = COALESCE("metadata", '{}'::jsonb) || CAST(${JSON.stringify({ errorCode: error instanceof AppError ? error.code : "BILLING_PROVIDER_ERROR" })} AS jsonb),
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${requestId}::uuid AND "status" = 'PROVIDER_PENDING'
    `);
  }

  private async createOpenChangeRequest(tenantId: string, context: Awaited<ReturnType<BillingChangeService["loadContext"]>>, idempotencyKey: string): Promise<OpenRequestResult> {
    const lockKey = `billing-plan-change:${tenantId}`;
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`);
      const openRows = await tx.$queryRaw<OpenChangeRow[]>(Prisma.sql`
        SELECT "id", "toPlanId", "toPriceVersionId", "changeType", "requestedEffectiveAt", "effectiveAt", "status", "requiresNewMandate", "metadata"
        FROM billing."SubscriptionChangeRequest"
        WHERE "tenantId" = ${tenantId}::uuid AND "subscriptionId" = ${context.subscription.id}::uuid
          AND "status" IN ('PENDING','PROVIDER_PENDING','AWAITING_AUTH','SCHEDULED')
        ORDER BY "createdAt" DESC LIMIT 1 FOR UPDATE
      `);
      const open = openRows[0];
      if (open) {
        const openKey = open.metadata && typeof open.metadata.idempotencyKey === "string" ? open.metadata.idempotencyKey : null;
        if (openKey === idempotencyKey && open.toPriceVersionId === context.targetPrice.id) {
          if (open.status === "SCHEDULED") return { id: open.id, replayed: true, effectiveAt: open.effectiveAt ?? open.requestedEffectiveAt };
          throw new AppError("Plan change is still being processed", 409, "BILLING_CHANGE_IN_PROGRESS", {
            userMessage: "Your plan change is still being processed. Refresh Subscription & Billing before retrying."
          });
        }
        throw new AppError("Another subscription change is already pending", 409, "BILLING_CHANGE_ALREADY_PENDING", {
          userMessage: "A subscription change is already pending. Review it in Subscription & Billing before starting another change."
        });
      }
      const id = randomUUID();
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO billing."SubscriptionChangeRequest" (
          "id", "tenantId", "subscriptionId", "fromPlanId", "toPlanId", "fromPriceVersionId", "toPriceVersionId",
          "changeType", "requestedEffectiveAt", "status", "requiresNewMandate", "metadata", "createdAt", "updatedAt"
        ) VALUES (
          ${id}::uuid, ${tenantId}::uuid, ${context.subscription.id}::uuid, ${context.subscription.planId}::uuid, ${context.targetPrice.planId}::uuid,
          ${context.providerSubscription!.priceVersionId}::uuid, ${context.targetPrice.id}::uuid, ${context.changeType}, ${context.subscription.currentPeriodEnd},
          'PROVIDER_PENDING', false, CAST(${JSON.stringify({ idempotencyKey })} AS jsonb), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `);
      return { id, replayed: false, effectiveAt: null };
    });
  }

  private async loadContext(tenantId: string, input: PlanChangePreviewInput) {
    const subscription = await prisma.tenantSubscription.findUnique({ where: { tenantId }, include: { plan: true } });
    if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
    const targetCycle = input.planCode === "FREE" ? "MONTHLY" : input.billingCycle;
    const targetPrice = await this.repository.findPrice(input.planCode, targetCycle);
    if (!targetPrice) throw new AppError("Selected public price is unavailable", 404, "BILLING_PRICE_NOT_FOUND");
    if (targetPrice.planId === subscription.planId) throw new AppError("Selected plan is already active", 409, "BILLING_PLAN_ALREADY_ACTIVE");
    const targetPlan = await prisma.saasPlan.findUnique({ where: { id: targetPrice.planId } });
    if (!targetPlan || targetPlan.status !== "ACTIVE" || !targetPlan.isPublic) throw new AppError("Selected plan is unavailable", 404, "BILLING_PRICE_NOT_FOUND");
    const providerRows = await prisma.$queryRaw<ProviderSubscriptionRow[]>(Prisma.sql`
      SELECT "id", "priceVersionId", "provider", "providerSubscriptionId", "paymentMethodFamily", "status", "currentStart", "currentEnd", "cancelAtPeriodEnd"
      FROM billing."ProviderSubscription"
      WHERE "tenantId" = ${tenantId}::uuid AND "subscriptionId" = ${subscription.id}::uuid
      ORDER BY "createdAt" DESC LIMIT 1
    `);
    const providerSubscription = providerRows[0] ?? null;
    const changeType = subscription.plan.code === "FREE" ? "UPGRADE" : input.planCode === "FREE" ? "TO_FREE" : targetPlan.sortOrder > subscription.plan.sortOrder ? "UPGRADE" : "DOWNGRADE";
    const effectiveAt = changeType === "UPGRADE" ? new Date() : subscription.currentPeriodEnd ?? new Date();
    return { subscription, targetPrice, targetPlan, providerSubscription, changeType, effectiveAt };
  }

  private async activeProviderContext(tenantId: string) {
    const subscription = await prisma.tenantSubscription.findUnique({ where: { tenantId }, include: { plan: true } });
    if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
    const rows = await prisma.$queryRaw<ProviderSubscriptionRow[]>(Prisma.sql`
      SELECT "id", "priceVersionId", "provider", "providerSubscriptionId", "paymentMethodFamily", "status", "currentStart", "currentEnd", "cancelAtPeriodEnd"
      FROM billing."ProviderSubscription"
      WHERE "tenantId" = ${tenantId}::uuid AND "subscriptionId" = ${subscription.id}::uuid
      ORDER BY "createdAt" DESC LIMIT 1
    `);
    return { subscription, mapping: rows[0] ?? null };
  }

  private async currentPrice(providerSubscription: ProviderSubscriptionRow | null) {
    if (!providerSubscription) return null;
    const rows = await prisma.$queryRaw<Array<Pick<PriceVersionRow, "amount" | "currency" | "billingCycle">>>(Prisma.sql`
      SELECT "amount", "currency", "billingCycle" FROM billing."SaasPriceVersion" WHERE "id" = ${providerSubscription.priceVersionId}::uuid LIMIT 1
    `);
    return rows[0] ?? null;
  }
}

function providerChargeAmount(baseAmount: number) {
  const tax = baseAmount * (config.BILLING_GST_RATE_BPS / 10000);
  return Math.round((baseAmount + tax + Number.EPSILON) * 100) / 100;
}
