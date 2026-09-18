import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { enqueueSubscriptionTransitionNotification } from "../../notifications/service/subscription-transition-notification";

type ScheduledChangeRow = {
  providerSubscriptionRowId: string;
  tenantId: string;
  subscriptionId: string;
  changeRequestId: string;
  changeType: string;
  toPlanId: string;
  toPriceVersionId: string | null;
  targetProviderPlanId: string | null;
};

export class BillingChangeReconciliationService {
  async reconcileProviderSubscriptionUpdated(input: {
    provider: string;
    providerSubscriptionId: string;
    providerPlanId: string | null;
    hasScheduledChanges: boolean;
    currentStart: Date | null;
    currentEnd: Date | null;
    eventCreatedAt: Date;
    providerEventId: string;
  }) {
    if (input.hasScheduledChanges) return { applied: false, reason: "PROVIDER_CHANGE_STILL_SCHEDULED" };
    if (!input.providerPlanId) return { applied: false, reason: "PROVIDER_PLAN_ID_MISSING" };

    const rows = await prisma.$queryRaw<ScheduledChangeRow[]>(Prisma.sql`
      SELECT ps."id" AS "providerSubscriptionRowId", ps."tenantId", ps."subscriptionId",
             cr."id" AS "changeRequestId", cr."changeType", cr."toPlanId", cr."toPriceVersionId",
             pv."providerPlanId" AS "targetProviderPlanId"
      FROM billing."ProviderSubscription" ps
      JOIN billing."SubscriptionChangeRequest" cr
        ON cr."subscriptionId" = ps."subscriptionId" AND cr."tenantId" = ps."tenantId"
       AND cr."status" IN ('PROVIDER_PENDING','SCHEDULED') AND cr."changeType" IN ('UPGRADE','DOWNGRADE')
      LEFT JOIN billing."SaasPriceVersion" pv ON pv."id" = cr."toPriceVersionId" AND pv."provider" = ${input.provider}
      WHERE ps."provider" = ${input.provider} AND ps."providerSubscriptionId" = ${input.providerSubscriptionId}
      ORDER BY cr."createdAt" DESC
      LIMIT 1
    `);
    const scheduled = rows[0];
    if (!scheduled) return { applied: false, reason: "NO_SCHEDULED_CHANGE" };
    if (!scheduled.toPriceVersionId || !scheduled.targetProviderPlanId) {
      throw new AppError("Scheduled plan change price mapping is incomplete", 409, "BILLING_CHANGE_PRICE_MAPPING_MISSING");
    }
    if (scheduled.targetProviderPlanId !== input.providerPlanId) {
      return { applied: false, reason: "PROVIDER_TARGET_NOT_ACTIVE" };
    }

    return prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<ScheduledChangeRow[]>(Prisma.sql`
        SELECT ps."id" AS "providerSubscriptionRowId", ps."tenantId", ps."subscriptionId",
               cr."id" AS "changeRequestId", cr."changeType", cr."toPlanId", cr."toPriceVersionId",
               pv."providerPlanId" AS "targetProviderPlanId"
        FROM billing."ProviderSubscription" ps
        JOIN billing."SubscriptionChangeRequest" cr
          ON cr."subscriptionId" = ps."subscriptionId" AND cr."tenantId" = ps."tenantId"
         AND cr."status" IN ('PROVIDER_PENDING','SCHEDULED') AND cr."changeType" IN ('UPGRADE','DOWNGRADE')
        LEFT JOIN billing."SaasPriceVersion" pv ON pv."id" = cr."toPriceVersionId" AND pv."provider" = ${input.provider}
        WHERE ps."id" = ${scheduled.providerSubscriptionRowId}::uuid AND ps."provider" = ${input.provider}
          AND cr."id" = ${scheduled.changeRequestId}::uuid
        FOR UPDATE OF ps, cr
      `);
      const locked = lockedRows[0];
      if (!locked) return { applied: false, reason: "CHANGE_ALREADY_RECONCILED" };

      const subscription = await tx.tenantSubscription.findUnique({ where: { tenantId: locked.tenantId } });
      if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");

      const after = await tx.tenantSubscription.update({
        where: { tenantId: locked.tenantId },
        data: {
          planId: locked.toPlanId,
          status: "ACTIVE",
          currentPeriodStart: input.currentStart ?? undefined,
          currentPeriodEnd: input.currentEnd ?? undefined,
          graceEndsAt: null,
          suspendedAt: null,
          suspensionReason: null,
          cancelAtPeriodEnd: false,
          cancelledAt: null
        }
      });

      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."ProviderSubscription"
        SET "priceVersionId" = ${locked.toPriceVersionId}::uuid,
            "status" = 'ACTIVE',
            "currentStart" = COALESCE(${input.currentStart}, "currentStart"),
            "currentEnd" = COALESCE(${input.currentEnd}, "currentEnd"),
            "metadata" = COALESCE("metadata", '{}'::jsonb)
              - 'pendingChangeRequestId'
              - 'pendingTargetPriceVersionId'
              - 'pendingTargetProviderPlanId'
              - 'pendingChangeEffectiveAt'
              - 'pendingChangeType',
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${locked.providerSubscriptionRowId}::uuid AND "provider" = ${input.provider}
      `);

      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."SubscriptionChangeRequest"
        SET "status" = 'COMPLETED', "effectiveAt" = ${input.eventCreatedAt},
            "completedAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${locked.changeRequestId}::uuid AND "status" IN ('PROVIDER_PENDING','SCHEDULED')
      `);

      const notificationIdempotencyKey = `plan-change-effective-${input.provider}-${input.providerEventId}`;
      await tx.subscriptionEvent.upsert({
        where: {
          tenantId_idempotencyKey: {
            tenantId: locked.tenantId,
            idempotencyKey: notificationIdempotencyKey
          }
        },
        create: {
          tenantId: locked.tenantId,
          subscriptionId: locked.subscriptionId,
          eventType: "PLAN_CHANGE_EFFECTIVE",
          previousStatus: subscription.status,
          newStatus: "ACTIVE",
          reason: "Scheduled provider plan change became effective",
          idempotencyKey: notificationIdempotencyKey,
          metadata: {
            changeRequestId: locked.changeRequestId,
            changeType: locked.changeType,
            fromPlanId: subscription.planId,
            toPlanId: locked.toPlanId,
            toPriceVersionId: locked.toPriceVersionId,
            provider: input.provider,
            providerSubscriptionId: input.providerSubscriptionId,
            providerPlanId: input.providerPlanId,
            effectiveAt: input.eventCreatedAt.toISOString()
          }
        },
        update: {}
      });

      await enqueueSubscriptionTransitionNotification({
        before: subscription,
        after,
        eventType: "PLAN_CHANGE_EFFECTIVE",
        idempotencyKey: notificationIdempotencyKey
      }, tx);

      return { applied: true, changeRequestId: locked.changeRequestId, changeType: locked.changeType, planId: locked.toPlanId };
    });
  }

  async reconcileProviderSubscriptionCancelled(input: {
    provider: string;
    providerSubscriptionId: string;
    eventCreatedAt: Date;
    providerEventId: string;
  }) {
    const rows = await prisma.$queryRaw<ScheduledChangeRow[]>(Prisma.sql`
      SELECT ps."id" AS "providerSubscriptionRowId", ps."tenantId", ps."subscriptionId",
             cr."id" AS "changeRequestId", cr."changeType", cr."toPlanId", cr."toPriceVersionId",
             pv."providerPlanId" AS "targetProviderPlanId"
      FROM billing."ProviderSubscription" ps
      JOIN billing."SubscriptionChangeRequest" cr
        ON cr."subscriptionId" = ps."subscriptionId" AND cr."tenantId" = ps."tenantId"
       AND cr."status" IN ('PROVIDER_PENDING','SCHEDULED') AND cr."changeType" = 'CANCEL'
      LEFT JOIN billing."SaasPriceVersion" pv ON pv."id" = cr."toPriceVersionId"
      WHERE ps."provider" = ${input.provider} AND ps."providerSubscriptionId" = ${input.providerSubscriptionId}
      ORDER BY cr."createdAt" DESC LIMIT 1
    `);
    const scheduled = rows[0];
    if (!scheduled) return { applied: false, reason: "NO_SCHEDULED_CANCELLATION" };

    return prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<ScheduledChangeRow[]>(Prisma.sql`
        SELECT ps."id" AS "providerSubscriptionRowId", ps."tenantId", ps."subscriptionId",
               cr."id" AS "changeRequestId", cr."changeType", cr."toPlanId", cr."toPriceVersionId",
               pv."providerPlanId" AS "targetProviderPlanId"
        FROM billing."ProviderSubscription" ps
        JOIN billing."SubscriptionChangeRequest" cr
          ON cr."subscriptionId" = ps."subscriptionId" AND cr."tenantId" = ps."tenantId"
         AND cr."status" IN ('PROVIDER_PENDING','SCHEDULED') AND cr."changeType" = 'CANCEL'
        LEFT JOIN billing."SaasPriceVersion" pv ON pv."id" = cr."toPriceVersionId"
        WHERE ps."id" = ${scheduled.providerSubscriptionRowId}::uuid AND ps."provider" = ${input.provider}
          AND cr."id" = ${scheduled.changeRequestId}::uuid
        FOR UPDATE OF ps, cr
      `);
      const locked = lockedRows[0];
      if (!locked) return { applied: false, reason: "CANCELLATION_ALREADY_RECONCILED" };

      const subscription = await tx.tenantSubscription.findUnique({ where: { tenantId: locked.tenantId } });
      if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");

      const after = await tx.tenantSubscription.update({
        where: { tenantId: locked.tenantId },
        data: {
          status: "CANCELLED",
          graceEndsAt: null,
          cancelAtPeriodEnd: false,
          cancelledAt: input.eventCreatedAt,
          suspendedAt: null,
          suspensionReason: null
        }
      });

      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."ProviderSubscription"
        SET "status" = 'CANCELLED', "cancelAtPeriodEnd" = false,
            "metadata" = COALESCE("metadata", '{}'::jsonb) - 'pendingCancellationChangeRequestId',
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${locked.providerSubscriptionRowId}::uuid AND "provider" = ${input.provider}
      `);

      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."SubscriptionChangeRequest"
        SET "status" = 'COMPLETED', "effectiveAt" = ${input.eventCreatedAt},
            "completedAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${locked.changeRequestId}::uuid AND "status" IN ('PROVIDER_PENDING','SCHEDULED')
      `);

      const idempotencyKey = `cancellation-effective-${input.provider}-${input.providerEventId}`.slice(0, 120);
      await tx.subscriptionEvent.upsert({
        where: {
          tenantId_idempotencyKey: {
            tenantId: locked.tenantId,
            idempotencyKey
          }
        },
        create: {
          tenantId: locked.tenantId,
          subscriptionId: locked.subscriptionId,
          eventType: "SUBSCRIPTION_CANCELLED",
          previousStatus: subscription.status,
          newStatus: "CANCELLED",
          reason: "Provider confirmed paid subscription cancellation; BrickOps access ended without a FREE fallback",
          idempotencyKey,
          metadata: {
            changeRequestId: locked.changeRequestId,
            planId: subscription.planId,
            provider: input.provider,
            providerSubscriptionId: input.providerSubscriptionId,
            effectiveAt: input.eventCreatedAt.toISOString()
          }
        },
        update: {}
      });

      await enqueueSubscriptionTransitionNotification({
        before: subscription,
        after,
        eventType: "SUBSCRIPTION_CANCELLED",
        idempotencyKey
      }, tx);

      return { applied: true, changeRequestId: locked.changeRequestId, planId: subscription.planId, status: "CANCELLED" as const };
    });
  }
}
