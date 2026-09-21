import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { enqueueSubscriptionTransitionNotification } from "../../notifications/service/subscription-transition-notification";
import { getBillingProvider } from "../provider/billing-provider.factory";

type ProviderSubscriptionRow = {
  id: string;
  priceVersionId: string;
  provider: string;
  providerSubscriptionId: string;
  status: string;
  currentEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

type CancellationRequestRow = {
  id: string;
  status: string;
  requestedEffectiveAt: Date | null;
  effectiveAt: Date | null;
  metadata: Record<string, unknown> | null;
};

export class BillingCancellationService {
  async scheduleAtPeriodEnd(tenantId: string, input: { idempotencyKey: string }) {
    const subscription = await prisma.tenantSubscription.findUnique({ where: { tenantId }, include: { plan: true } });
    if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
    if (subscription.plan.code === "FREE" || subscription.plan.code === "LEGACY") {
      throw new AppError("There is no paid recurring subscription to cancel", 409, "BILLING_NOT_CANCELLABLE");
    }
    if (subscription.status !== "ACTIVE") {
      throw new AppError("Only an active paid subscription can be scheduled for cancellation", 409, "BILLING_CANCELLATION_STATE_INVALID", {
        userMessage: subscription.status === "TRIAL"
          ? "A trial has no recurring payment to cancel. You can let the trial expire or activate a paid plan."
          : "This subscription is not in a state that can be scheduled for cancellation."
      });
    }
    if (!subscription.currentPeriodEnd) throw new AppError("Current billing period is missing", 409, "BILLING_PERIOD_MISSING");

    const mappings = await prisma.$queryRaw<ProviderSubscriptionRow[]>(Prisma.sql`
      SELECT "id", "priceVersionId", "provider", "providerSubscriptionId", "status", "currentEnd", "cancelAtPeriodEnd"
      FROM billing."ProviderSubscription"
      WHERE "tenantId" = ${tenantId}::uuid AND "subscriptionId" = ${subscription.id}::uuid
      ORDER BY "createdAt" DESC LIMIT 1
    `);
    const mapping = mappings[0];
    if (!mapping) throw new AppError("Provider subscription is missing", 409, "BILLING_PROVIDER_SUBSCRIPTION_NOT_FOUND");

    const effectiveAt = subscription.currentPeriodEnd;
    if (subscription.cancelAtPeriodEnd || mapping.cancelAtPeriodEnd) {
      const scheduledRequests = await prisma.$queryRaw<CancellationRequestRow[]>(Prisma.sql`
        SELECT "id", "status", "requestedEffectiveAt", "effectiveAt", "metadata"
        FROM billing."SubscriptionChangeRequest"
        WHERE "tenantId" = ${tenantId}::uuid AND "subscriptionId" = ${subscription.id}::uuid
          AND "changeType" = 'CANCEL' AND "status" IN ('SCHEDULED','COMPLETED')
        ORDER BY CASE WHEN "metadata"->>'idempotencyKey' = ${input.idempotencyKey} THEN 0 ELSE 1 END,
                 "createdAt" DESC
        LIMIT 1
      `);
      const scheduledRequest = scheduledRequests[0];
      return {
        ...(scheduledRequest ? { changeRequestId: scheduledRequest.id } : {}),
        status: "SCHEDULED" as const,
        effectiveAt: scheduledRequest?.effectiveAt ?? effectiveAt,
        currentPlanRemainsActive: true,
        accessAfterPeriod: "CANCELLED" as const
      };
    }

    const provider = getBillingProvider();
    if (mapping.provider !== provider.name) throw new AppError("Payment provider mismatch", 409, "BILLING_PROVIDER_REFERENCE_MISMATCH");

    const requestId = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${`billing-cancel:${tenantId}`}, 0))`);

      const openChanges = await tx.$queryRaw<Array<{ id: string; changeType: string; status: string }>>(Prisma.sql`
        SELECT "id", "changeType", "status"
        FROM billing."SubscriptionChangeRequest"
        WHERE "tenantId" = ${tenantId}::uuid AND "subscriptionId" = ${subscription.id}::uuid
          AND "status" IN ('PENDING','PROVIDER_PENDING','AWAITING_AUTH','SCHEDULED')
        ORDER BY "createdAt" DESC LIMIT 1 FOR UPDATE
      `);
      const openChange = openChanges[0];
      if (openChange) {
        if (openChange.changeType === "CANCEL" && openChange.status === "SCHEDULED") return openChange.id;
        throw new AppError("Another subscription change is already pending", 409, "BILLING_CHANGE_ALREADY_PENDING", {
          userMessage: "A subscription change is already pending. Review it in Subscription & Billing before starting another change."
        });
      }

      const existingByKey = await tx.$queryRaw<CancellationRequestRow[]>(Prisma.sql`
        SELECT "id", "status", "requestedEffectiveAt", "effectiveAt", "metadata"
        FROM billing."SubscriptionChangeRequest"
        WHERE "tenantId" = ${tenantId}::uuid AND "subscriptionId" = ${subscription.id}::uuid
          AND "changeType" = 'CANCEL' AND "metadata"->>'idempotencyKey' = ${input.idempotencyKey}
        ORDER BY "createdAt" DESC LIMIT 1
      `);
      const replay = existingByKey[0];
      if (replay) {
        if (replay.status === "SCHEDULED" || replay.status === "COMPLETED") return replay.id;
        if (replay.status === "PROVIDER_PENDING") {
          throw new AppError("Cancellation request is still being processed", 409, "BILLING_CHANGE_IN_PROGRESS", {
            userMessage: "Your cancellation request is still being processed. Refresh Subscription & Billing before retrying."
          });
        }
      }

      const id = randomUUID();
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO billing."SubscriptionChangeRequest" (
          "id", "tenantId", "subscriptionId", "fromPlanId", "toPlanId", "fromPriceVersionId", "toPriceVersionId",
          "changeType", "requestedEffectiveAt", "status", "requiresNewMandate", "metadata", "createdAt", "updatedAt"
        ) VALUES (
          ${id}::uuid, ${tenantId}::uuid, ${subscription.id}::uuid, ${subscription.planId}::uuid, ${subscription.planId}::uuid,
          ${mapping.priceVersionId}::uuid, ${mapping.priceVersionId}::uuid, 'CANCEL', ${effectiveAt}, 'PROVIDER_PENDING', false,
          CAST(${JSON.stringify({ idempotencyKey: input.idempotencyKey })} AS jsonb), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `);
      return id;
    });

    const existingRequest = await prisma.$queryRaw<CancellationRequestRow[]>(Prisma.sql`
      SELECT "id", "status", "requestedEffectiveAt", "effectiveAt", "metadata"
      FROM billing."SubscriptionChangeRequest" WHERE "id" = ${requestId}::uuid LIMIT 1
    `);
    if (existingRequest[0]?.status === "SCHEDULED" || existingRequest[0]?.status === "COMPLETED") {
      return { changeRequestId: requestId, status: "SCHEDULED" as const, effectiveAt: existingRequest[0].effectiveAt ?? effectiveAt, currentPlanRemainsActive: true, accessAfterPeriod: "CANCELLED" as const };
    }

    try {
      await provider.cancelSubscription(mapping.providerSubscriptionId, true);
    } catch (error) {
      await prisma.$executeRaw(Prisma.sql`
        UPDATE billing."SubscriptionChangeRequest"
        SET "status" = 'FAILED', "metadata" = COALESCE("metadata", '{}'::jsonb) || CAST(${JSON.stringify({ errorCode: error instanceof AppError ? error.code : "BILLING_PROVIDER_ERROR" })} AS jsonb), "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${requestId}::uuid AND "status" = 'PROVIDER_PENDING'
      `);
      throw error;
    }

    try {
      await prisma.$transaction(async (tx) => {
        const changed = await tx.$executeRaw(Prisma.sql`
          UPDATE billing."SubscriptionChangeRequest"
          SET "status" = 'SCHEDULED', "effectiveAt" = ${effectiveAt},
              "metadata" = COALESCE("metadata", '{}'::jsonb) || CAST(${JSON.stringify({ provider: provider.name, providerSubscriptionId: mapping.providerSubscriptionId })} AS jsonb),
              "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = ${requestId}::uuid AND "status" = 'PROVIDER_PENDING'
        `);
        if (changed === 0) throw new AppError("Cancellation request state changed during provider update", 409, "BILLING_CHANGE_STATE_CONFLICT");

        const after = await tx.tenantSubscription.update({ where: { tenantId }, data: { cancelAtPeriodEnd: true } });
        await tx.$executeRaw(Prisma.sql`
          UPDATE billing."ProviderSubscription"
          SET "cancelAtPeriodEnd" = true,
              "metadata" = COALESCE("metadata", '{}'::jsonb) || CAST(${JSON.stringify({ pendingCancellationChangeRequestId: requestId, accessAfterPeriod: "CANCELLED" })} AS jsonb),
              "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = ${mapping.id}::uuid AND "provider" = ${provider.name}
        `);
        const notificationIdempotencyKey = `cancellation-scheduled-${requestId}`;
        await tx.subscriptionEvent.upsert({
          where: { tenantId_idempotencyKey: { tenantId, idempotencyKey: notificationIdempotencyKey } },
          create: {
            tenantId,
            subscriptionId: subscription.id,
            eventType: "CANCELLATION_SCHEDULED",
            previousStatus: subscription.status,
            newStatus: subscription.status,
            reason: "Paid subscription will end at the current billing-period boundary; no FREE fallback will be activated",
            idempotencyKey: notificationIdempotencyKey,
            metadata: { changeRequestId: requestId, effectiveAt: effectiveAt.toISOString(), provider: provider.name, providerSubscriptionId: mapping.providerSubscriptionId }
          },
          update: {}
        });

        await enqueueSubscriptionTransitionNotification({
          before: subscription,
          after,
          eventType: "CANCELLATION_SCHEDULED",
          idempotencyKey: notificationIdempotencyKey
        }, tx);
      });
    } catch {
      throw new AppError("Provider accepted cancellation but BrickOps reconciliation is pending", 503, "BILLING_CHANGE_RECONCILIATION_PENDING", {
        userMessage: "Your cancellation reached the payment provider but BrickOps is still syncing it. Do not submit another cancellation; refresh Subscription & Billing."
      });
    }

    return { changeRequestId: requestId, status: "SCHEDULED" as const, effectiveAt, currentPlanRemainsActive: true, accessAfterPeriod: "CANCELLED" as const };
  }
}
