import { Prisma, type SubscriptionStatus } from "@prisma/client";
import { resolveEffectiveSubscriptionStatus } from "../../../core/subscription/subscription-access.service";
import { prisma } from "../../../core/prisma/client";

export type SubscriptionRiskStatus =
  | "PAST_DUE"
  | "GRACE"
  | "SUSPENDED"
  | "EXPIRED"
  | "PAYMENT_PENDING"
  | "PAYMENT_HALTED";

export type SubscriptionRiskSource = {
  id: string;
  tenantId: string;
  status: SubscriptionStatus;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  graceEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
  providerStatus: string | null;
};

export function resolveSubscriptionRiskStatus(
  source: SubscriptionRiskSource,
  now = new Date()
): SubscriptionRiskStatus | null {
  const effectiveStatus = resolveEffectiveSubscriptionStatus(source, now);
  if (["PAST_DUE", "GRACE", "SUSPENDED", "EXPIRED"].includes(effectiveStatus)) {
    return effectiveStatus as SubscriptionRiskStatus;
  }

  const providerStatus = source.providerStatus?.toUpperCase() ?? null;
  if (providerStatus === "HALTED") return "PAYMENT_HALTED";
  if (providerStatus === "PENDING") return "PAYMENT_PENDING";
  return null;
}

export function subscriptionRiskPriority(status: SubscriptionRiskStatus) {
  return ["SUSPENDED", "EXPIRED", "PAYMENT_HALTED"].includes(status) ? "URGENT" as const : "HIGH" as const;
}

export function subscriptionRiskMessage(status: SubscriptionRiskStatus) {
  switch (status) {
    case "PAST_DUE":
    case "PAYMENT_PENDING":
      return "Subscription payment needs attention. Review billing to avoid service interruption.";
    case "GRACE":
      return "The subscription is in its grace period. Review billing before access is restricted.";
    case "SUSPENDED":
      return "The subscription is suspended. Review billing or contact support.";
    case "EXPIRED":
      return "The subscription has expired. Renew to restore full access.";
    case "PAYMENT_HALTED":
      return "The payment provider has halted subscription collection. Review billing immediately.";
  }
}

export async function loadSubscriptionRiskSource(tenantId: string, subscriptionId: string) {
  const rows = await prisma.$queryRaw<SubscriptionRiskSource[]>(Prisma.sql`
    SELECT
      ts."id",
      ts."tenantId",
      ts."status",
      ts."trialEndsAt",
      ts."currentPeriodEnd",
      ts."graceEndsAt",
      ts."cancelAtPeriodEnd",
      provider."status" AS "providerStatus"
    FROM "TenantSubscription" ts
    LEFT JOIN LATERAL (
      SELECT ps."status"
      FROM billing."ProviderSubscription" ps
      WHERE ps."tenantId" = ts."tenantId"
        AND ps."subscriptionId" = ts."id"
      ORDER BY ps."updatedAt" DESC
      LIMIT 1
    ) provider ON TRUE
    WHERE ts."tenantId" = ${tenantId}::uuid
      AND ts."id" = ${subscriptionId}::uuid
    LIMIT 1
  `);
  return rows[0] ?? null;
}
