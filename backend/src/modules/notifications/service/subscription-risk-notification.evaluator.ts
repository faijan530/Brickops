import { Prisma, type SubscriptionStatus } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { notificationConditionRepository } from "../repository/notification-condition.repository";
import { enqueueNotificationIntent } from "./notification-outbox-event";
import { requestNotificationWorkerRun } from "./notification-workers";
import {
  resolveSubscriptionRiskStatus,
  subscriptionRiskMessage,
  subscriptionRiskPriority,
  type SubscriptionRiskStatus
} from "./subscription-risk.policy";

type SubscriptionCandidate = {
  id: string;
  tenantId: string;
  status: SubscriptionStatus;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  graceEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
  providerStatus: string | null;
  conditionStatus: "ACTIVE" | "CLEARED" | null;
};

function boundedBatch(value: number | undefined) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 500) : 100;
}

function subscriptionRiskTitle(status: SubscriptionRiskStatus) {
  if (status === "SUSPENDED") return "Subscription suspended";
  if (status === "EXPIRED") return "Subscription expired";
  if (status === "PAYMENT_HALTED") return "Subscription payment halted";
  if (status === "GRACE") return "Subscription in grace period";
  return "Subscription payment needs attention";
}

export class SubscriptionRiskNotificationEvaluator {
  async runOnce(limit?: number) {
    const batchSize = boundedBatch(limit);

    const rows = await prisma.$queryRaw<SubscriptionCandidate[]>(Prisma.sql`
      SELECT
        ts."id",
        ts."tenantId",
        ts."status",
        ts."trialEndsAt",
        ts."currentPeriodEnd",
        ts."graceEndsAt",
        ts."cancelAtPeriodEnd",
        provider."status" AS "providerStatus",
        cs."status"::text AS "conditionStatus"
      FROM "TenantSubscription" ts
      JOIN "Tenant" t
        ON t."id" = ts."tenantId"
       AND t."status" = 'ACTIVE'
       AND t."deletedAt" IS NULL
      LEFT JOIN LATERAL (
        SELECT ps."status"
        FROM billing."ProviderSubscription" ps
        WHERE ps."tenantId" = ts."tenantId"
          AND ps."subscriptionId" = ts."id"
        ORDER BY ps."updatedAt" DESC
        LIMIT 1
      ) provider ON TRUE
      LEFT JOIN "NotificationConditionState" cs
        ON cs."tenantId" = ts."tenantId"
       AND cs."conditionType" = 'SUBSCRIPTION_RISK'
       AND cs."referenceType" = 'tenant_subscription'
       AND cs."referenceId" = ts."id"
      WHERE
        cs."status" = 'ACTIVE'::"NotificationConditionStatus"
        OR ts."status" IN ('PAST_DUE', 'GRACE', 'SUSPENDED', 'EXPIRED')
        OR (
          ts."status" = 'TRIAL'
          AND ts."trialEndsAt" IS NOT NULL
          AND ts."trialEndsAt" <= CURRENT_TIMESTAMP
        )
        OR (
          ts."status" IN ('ACTIVE', 'PAST_DUE', 'GRACE')
          AND ts."currentPeriodEnd" IS NOT NULL
          AND ts."currentPeriodEnd" <= CURRENT_TIMESTAMP
          AND ts."cancelAtPeriodEnd" = false
        )
        OR UPPER(COALESCE(provider."status", '')) IN ('PENDING', 'HALTED')
      ORDER BY
        COALESCE(cs."lastEvaluatedAt", TIMESTAMP '1970-01-01 00:00:00') ASC,
        ts."updatedAt" ASC,
        ts."id" ASC
      LIMIT ${batchSize}
    `);

    let activated = 0;
    let unchanged = 0;
    let cleared = 0;

    for (const row of rows) {
      const riskStatus = resolveSubscriptionRiskStatus(row);

      if (!riskStatus) {
        if (row.conditionStatus === "ACTIVE") {
          const state = await notificationConditionRepository.clear({
            tenantId: row.tenantId,
            conditionType: "SUBSCRIPTION_RISK",
            referenceType: "tenant_subscription",
            referenceId: row.id
          });
          if (state) cleared += 1;
        }
        continue;
      }

      const result = await notificationConditionRepository.activate({
        tenantId: row.tenantId,
        conditionType: "SUBSCRIPTION_RISK",
        referenceType: "tenant_subscription",
        referenceId: row.id,
        fingerprint: riskStatus,
        onActivated: async (state, tx) => {
          const dedupeKey = ["SUBSCRIPTION_RISK", row.id, String(state.occurrence)].join(":");
          await enqueueNotificationIntent({
            notification: {
              tenantId: row.tenantId,
              eventType: "SUBSCRIPTION_RISK",
              category: "SYSTEM",
              title: subscriptionRiskTitle(riskStatus),
              message: subscriptionRiskMessage(riskStatus),
              priority: subscriptionRiskPriority(riskStatus),
              roleNames: ["Owner"],
              referenceType: "tenant_subscription",
              referenceId: row.id,
              webPath: "/dashboard/subscription",
              mobilePath: "/subscription",
              metadata: {
                status: riskStatus,
                occurrence: state.occurrence
              },
              dedupeKey,
              includeActor: true
            },
            aggregateType: "tenant_subscription",
            aggregateId: row.id,
            dedupeKey
          }, tx);
        }
      });

      if (result.activated) activated += 1;
      else unchanged += 1;
    }

    if (activated > 0) requestNotificationWorkerRun();

    return {
      evaluated: rows.length,
      activated,
      unchanged,
      cleared
    };
  }
}

export const subscriptionRiskNotificationEvaluator = new SubscriptionRiskNotificationEvaluator();
