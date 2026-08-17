import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";

type ScheduledChangeRow = {
  providerSubscriptionRowId: string;
  tenantId: string;
  subscriptionId: string;
  changeRequestId: string;
  toPlanId: string;
  toPriceVersionId: string | null;
  targetProviderPlanId: string | null;
};

export class BillingChangeReconciliationService {
  async reconcileProviderSubscriptionUpdated(input: {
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
             cr."id" AS "changeRequestId", cr."toPlanId", cr."toPriceVersionId",
             pv."providerPlanId" AS "targetProviderPlanId"
      FROM billing."ProviderSubscription" ps
      JOIN billing."SubscriptionChangeRequest" cr
        ON cr."subscriptionId" = ps."subscriptionId" AND cr."tenantId" = ps."tenantId" AND cr."status" = 'SCHEDULED'
      LEFT JOIN billing."SaasPriceVersion" pv ON pv."id" = cr."toPriceVersionId"
      WHERE ps."provider" = 'razorpay' AND ps."providerSubscriptionId" = ${input.providerSubscriptionId}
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
               cr."id" AS "changeRequestId", cr."toPlanId", cr."toPriceVersionId",
               pv."providerPlanId" AS "targetProviderPlanId"
        FROM billing."ProviderSubscription" ps
        JOIN billing."SubscriptionChangeRequest" cr
          ON cr."subscriptionId" = ps."subscriptionId" AND cr."tenantId" = ps."tenantId" AND cr."status" = 'SCHEDULED'
        LEFT JOIN billing."SaasPriceVersion" pv ON pv."id" = cr."toPriceVersionId"
        WHERE ps."id" = ${scheduled.providerSubscriptionRowId}::uuid AND cr."id" = ${scheduled.changeRequestId}::uuid
        FOR UPDATE OF ps, cr
      `);
      const locked = lockedRows[0];
      if (!locked) return { applied: false, reason: "CHANGE_ALREADY_RECONCILED" };

      const subscription = await tx.tenantSubscription.findUnique({ where: { tenantId: locked.tenantId } });
      if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");

      await tx.tenantSubscription.update({
        where: { tenantId: locked.tenantId },
        data: {
          planId: locked.toPlanId,
          status: "ACTIVE",
          currentPeriodStart: input.currentStart ?? undefined,
          currentPeriodEnd: input.currentEnd ?? undefined,
          graceEndsAt: null,
          suspendedAt: null,
          suspensionReason: null,
          cancelAtPeriodEnd: false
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
              - 'pendingChangeEffectiveAt',
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${locked.providerSubscriptionRowId}::uuid
      `);

      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."SubscriptionChangeRequest"
        SET "status" = 'COMPLETED', "effectiveAt" = ${input.eventCreatedAt}, "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${locked.changeRequestId}::uuid AND "status" = 'SCHEDULED'
      `);

      await tx.subscriptionEvent.upsert({
        where: {
          tenantId_idempotencyKey: {
            tenantId: locked.tenantId,
            idempotencyKey: `plan-change-effective-razorpay-${input.providerEventId}`
          }
        },
        create: {
          tenantId: locked.tenantId,
          subscriptionId: locked.subscriptionId,
          eventType: "PLAN_CHANGE_EFFECTIVE",
          previousStatus: subscription.status,
          newStatus: "ACTIVE",
          reason: "Scheduled provider plan change became effective",
          idempotencyKey: `plan-change-effective-razorpay-${input.providerEventId}`,
          metadata: {
            changeRequestId: locked.changeRequestId,
            fromPlanId: subscription.planId,
            toPlanId: locked.toPlanId,
            toPriceVersionId: locked.toPriceVersionId,
            providerSubscriptionId: input.providerSubscriptionId,
            providerPlanId: input.providerPlanId,
            effectiveAt: input.eventCreatedAt.toISOString()
          }
        },
        update: {}
      });

      return { applied: true, changeRequestId: locked.changeRequestId, planId: locked.toPlanId };
    });
  }
}
