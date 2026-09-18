import type { Prisma } from "@prisma/client";
import { notificationConditionRepository } from "../repository/notification-condition.repository";
import { enqueueNotificationIntent } from "./notification-outbox-event";
import {
  resolveSubscriptionRiskStatus,
  subscriptionRiskMessage,
  subscriptionRiskPriority
} from "./subscription-risk.policy";

type SubscriptionTransition = {
  id: string;
  tenantId: string;
  status: any;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  graceEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
};

function transitionCopy(
  eventType: string,
  before: SubscriptionTransition,
  after: SubscriptionTransition
) {
  switch (eventType) {
    case "SUBSCRIPTION_ACTIVATED":
      return { title: "Subscription activated", message: "Your subscription is active.", priority: "NORMAL" as const };
    case "SUBSCRIPTION_RENEWED":
      return { title: "Subscription renewed", message: "Your subscription has been renewed successfully.", priority: "NORMAL" as const };
    case "SUBSCRIPTION_REACTIVATED":
      return { title: "Subscription reactivated", message: "Subscription access has been restored.", priority: "HIGH" as const };
    case "SUBSCRIPTION_CANCEL_SCHEDULED":
    case "CANCELLATION_SCHEDULED":
      return { title: "Subscription cancellation scheduled", message: "Your subscription is scheduled to end at the current period boundary.", priority: "HIGH" as const };
    case "SUBSCRIPTION_CANCELLED":
      return { title: "Subscription cancelled", message: "Your subscription has been cancelled.", priority: "HIGH" as const };
  }

  if (after.status === "CANCELLED" && before.status !== "CANCELLED") {
    return { title: "Subscription cancelled", message: "Your subscription has been cancelled.", priority: "HIGH" as const };
  }

  if (
    after.status === "ACTIVE"
    && ["PAST_DUE", "GRACE", "SUSPENDED"].includes(String(before.status))
  ) {
    return {
      title: "Subscription access restored",
      message: "Subscription payment recovery is complete and access has been restored.",
      priority: "HIGH" as const
    };
  }

  return null;
}

export async function enqueueSubscriptionTransitionNotification(input: {
  before: SubscriptionTransition;
  after: SubscriptionTransition;
  eventType: string;
  idempotencyKey: string;
}, tx: Prisma.TransactionClient) {
  const riskStatus = resolveSubscriptionRiskStatus({
    ...input.after,
    providerStatus: null
  });

  if (riskStatus) {
    await notificationConditionRepository.activate({
      tenantId: input.after.tenantId,
      conditionType: "SUBSCRIPTION_RISK",
      referenceType: "tenant_subscription",
      referenceId: input.after.id,
      fingerprint: riskStatus,
      onActivated: async (state, conditionTx) => {
        const dedupeKey = ["SUBSCRIPTION_RISK", input.after.id, String(state.occurrence)].join(":");
        await enqueueNotificationIntent({
          notification: {
            tenantId: input.after.tenantId,
            eventType: "SUBSCRIPTION_RISK",
            category: "SYSTEM",
            title: riskStatus === "SUSPENDED" ? "Subscription suspended" : "Subscription needs attention",
            message: subscriptionRiskMessage(riskStatus),
            priority: subscriptionRiskPriority(riskStatus),
            roleNames: ["Owner"],
            referenceType: "tenant_subscription",
            referenceId: input.after.id,
            webPath: "/dashboard/subscription",
            mobilePath: "/subscription",
            metadata: {
              status: riskStatus,
              occurrence: state.occurrence,
              sourceEventType: input.eventType
            },
            dedupeKey,
            includeActor: true
          },
          aggregateType: "tenant_subscription",
          aggregateId: input.after.id,
          dedupeKey
        }, conditionTx);
      }
    }, tx);
    return;
  }

  await notificationConditionRepository.clear({
    tenantId: input.after.tenantId,
    conditionType: "SUBSCRIPTION_RISK",
    referenceType: "tenant_subscription",
    referenceId: input.after.id
  }, tx);

  const copy = transitionCopy(input.eventType, input.before, input.after);
  if (!copy) return;

  const dedupeKey = ["SUBSCRIPTION_EVENT", input.eventType, input.idempotencyKey].join(":");
  await enqueueNotificationIntent({
    notification: {
      tenantId: input.after.tenantId,
      eventType: input.eventType,
      category: "SYSTEM",
      title: copy.title,
      message: copy.message,
      priority: copy.priority,
      roleNames: ["Owner"],
      referenceType: "tenant_subscription",
      referenceId: input.after.id,
      webPath: "/dashboard/subscription",
      mobilePath: "/subscription",
      metadata: {
        eventType: input.eventType,
        status: String(input.after.status)
      },
      dedupeKey,
      includeActor: true
    },
    aggregateType: "tenant_subscription",
    aggregateId: input.after.id,
    dedupeKey
  }, tx);
}
