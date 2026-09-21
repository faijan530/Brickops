import { Prisma, type SubscriptionStatus } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { enqueueSubscriptionTransitionNotification } from "../../notifications/service/subscription-transition-notification";
import { getBillingProvider } from "../provider/billing-provider.factory";
import type { ProviderSubscriptionSnapshot } from "../provider/payment-provider";
import { BillingChangeReconciliationService } from "./billing-change-reconciliation.service";
import { BillingService } from "./billing.service";

type ProviderMappingRow = { id: string; tenantId: string; subscriptionId: string; provider: string; providerSubscriptionId: string; status: string };
type PaymentReconciliationOutcome = { duplicate?: boolean } & Record<string, unknown>;
export type BillingReconciliationSource = "PAYMENT_RECOVERY" | "SCHEDULED_RECONCILIATION";

export class BillingProviderReconciliationService {
  private readonly billing = new BillingService();
  private readonly changes = new BillingChangeReconciliationService();

  async reconcileOne(providerSubscriptionId: string, source: BillingReconciliationSource = "SCHEDULED_RECONCILIATION") {
    const provider = getBillingProvider();
    const mappings = await prisma.$queryRaw<ProviderMappingRow[]>(Prisma.sql`
      SELECT "id", "tenantId", "subscriptionId", "provider", "providerSubscriptionId", "status"
      FROM billing."ProviderSubscription"
      WHERE "provider" = ${provider.name} AND "providerSubscriptionId" = ${providerSubscriptionId} LIMIT 1
    `);
    const mapping = mappings[0];
    if (!mapping) return { found: false, provider: provider.name, providerSubscriptionId };
    const snapshot = await provider.fetchSubscription(providerSubscriptionId);
    if (snapshot.id !== providerSubscriptionId) throw new AppError("Provider subscription response does not match the BrickOps mapping", 409, "BILLING_PROVIDER_REFERENCE_MISMATCH");

    const observedAt = new Date();
    const fingerprint = `${snapshot.status}:${snapshot.providerPlanId ?? "no-plan"}:${snapshot.currentEnd?.toISOString() ?? "no-period"}:${snapshot.hasScheduledChanges ? "scheduled" : "stable"}`;
    if (snapshot.providerPlanId && !snapshot.hasScheduledChanges) {
      await this.changes.reconcileProviderSubscriptionUpdated({
        provider: provider.name,
        providerSubscriptionId,
        providerPlanId: snapshot.providerPlanId,
        hasScheduledChanges: false,
        currentStart: snapshot.currentStart,
        currentEnd: snapshot.currentEnd,
        eventCreatedAt: observedAt,
        providerEventId: `reconcile-plan-${fingerprint}`
      });
    }
    if (snapshot.status === "cancelled") {
      const cancellation = await this.changes.reconcileProviderSubscriptionCancelled({
        provider: provider.name,
        providerSubscriptionId,
        eventCreatedAt: snapshot.endedAt ?? observedAt,
        providerEventId: `reconcile-cancel-${fingerprint}`
      });
      if (cancellation.applied) {
        return { found: true, source, provider: provider.name, providerSubscriptionId, snapshot, outcome: "CANCELLED" };
      }
    }

    let paymentOutcome: PaymentReconciliationOutcome | null = null;
    if (snapshot.status === "active") {
      const latest = await provider.fetchLatestSubscriptionPayment(providerSubscriptionId);
      if (latest?.paymentId) {
        const pendingCheckouts = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT "id" FROM billing."CheckoutSession" WHERE "provider" = ${provider.name} AND "providerSubscriptionId" = ${providerSubscriptionId} AND "status" <> 'COMPLETED' ORDER BY "createdAt" DESC LIMIT 1
        `);
        const outcome = pendingCheckouts[0]
          ? await this.billing.reconcileCheckoutPayment(providerSubscriptionId, latest.paymentId)
          : await this.billing.recordRecurringCharge({
              providerSubscriptionId,
              providerPaymentId: latest.paymentId,
              currentStart: snapshot.currentStart,
              currentEnd: snapshot.currentEnd,
              providerInvoiceId: latest.providerInvoiceId
            });
        if (outcome && typeof outcome === "object") paymentOutcome = outcome as PaymentReconciliationOutcome;
      }
    }
    const paidEvidenceRecovered = paymentOutcome !== null && paymentOutcome.duplicate !== true;
    const stateOutcome = await this.applyProviderState(mapping, snapshot, source, fingerprint, observedAt, paidEvidenceRecovered);
    return { found: true, source, provider: provider.name, providerSubscriptionId, snapshot, paymentOutcome, paidEvidenceRecovered, stateOutcome };
  }

  private async applyProviderState(
    mapping: ProviderMappingRow,
    snapshot: ProviderSubscriptionSnapshot,
    source: BillingReconciliationSource,
    fingerprint: string,
    observedAt: Date,
    paidEvidenceRecovered: boolean
  ) {
    const transition = internalTransition(snapshot.status);
    return prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<ProviderMappingRow[]>(Prisma.sql`
        SELECT "id", "tenantId", "subscriptionId", "provider", "providerSubscriptionId", "status" FROM billing."ProviderSubscription" WHERE "id" = ${mapping.id}::uuid AND "provider" = ${mapping.provider} FOR UPDATE
      `);
      const locked = lockedRows[0];
      if (!locked) return { applied: false, reason: "MAPPING_DISAPPEARED" };
      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."ProviderSubscription" SET "status" = ${providerStatus(snapshot.status)}, "paymentMethodFamily" = COALESCE(${snapshot.paymentMethodFamily}, "paymentMethodFamily"), "currentStart" = COALESCE(${snapshot.currentStart}, "currentStart"), "currentEnd" = COALESCE(${snapshot.currentEnd}, "currentEnd"), "metadata" = COALESCE("metadata", '{}'::jsonb) || CAST(${JSON.stringify({ lastReconciledAt: observedAt.toISOString(), lastReconciliationSource: source, providerStatus: snapshot.status, providerPlanId: snapshot.providerPlanId, hasScheduledChanges: snapshot.hasScheduledChanges, changeScheduledAt: snapshot.changeScheduledAt?.toISOString() ?? null, lastReconciliationError: null, lastReconciliationFailedAt: null })} AS jsonb), "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ${locked.id}::uuid
      `);
      if (!transition) return { applied: true, internalStatusChanged: false, providerStatus: snapshot.status };
      const subscription = await tx.tenantSubscription.findUnique({ where: { tenantId: locked.tenantId } });
      if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
      const previousStatus = subscription.status;
      if (transition.status === "ACTIVE" && ["PAST_DUE", "GRACE", "SUSPENDED"].includes(previousStatus) && !paidEvidenceRecovered) {
        return { applied: true, internalStatusChanged: false, providerStatus: snapshot.status, internalStatus: previousStatus, actionRequired: "OUTSTANDING_PAYMENT_REQUIRED" };
      }
      const after = await tx.tenantSubscription.update({
        where: { tenantId: locked.tenantId },
        data: {
          status: transition.status,
          currentPeriodStart: snapshot.currentStart ?? undefined,
          currentPeriodEnd: snapshot.currentEnd ?? undefined,
          graceEndsAt: transition.clearRecovery ? null : undefined,
          suspendedAt: transition.suspended ? observedAt : transition.clearRecovery ? null : undefined,
          suspensionReason: transition.suspended ? transition.reason : transition.clearRecovery ? null : undefined,
          cancelAtPeriodEnd: transition.status === "CANCELLED" ? false : undefined,
          cancelledAt: transition.status === "CANCELLED" ? snapshot.endedAt ?? observedAt : transition.clearRecovery ? null : undefined
        }
      });
      const idempotencyKey = `provider-reconciliation-${locked.provider}-${locked.providerSubscriptionId}-${fingerprint}`.slice(0, 120);
      await tx.subscriptionEvent.upsert({
        where: { tenantId_idempotencyKey: { tenantId: locked.tenantId, idempotencyKey } },
        create: {
          tenantId: locked.tenantId,
          subscriptionId: locked.subscriptionId,
          eventType: "PROVIDER_STATE_RECONCILED",
          previousStatus,
          newStatus: transition.status,
          reason: source === "PAYMENT_RECOVERY" ? "Provider state reconciled after customer payment recovery" : "Scheduled provider-state reconciliation",
          idempotencyKey,
          metadata: { provider: locked.provider, providerSubscriptionId: locked.providerSubscriptionId, providerStatus: snapshot.status, providerPlanId: snapshot.providerPlanId, source, paidEvidenceRecovered, observedAt: observedAt.toISOString() }
        },
        update: {}
      });

      await enqueueSubscriptionTransitionNotification({
        before: subscription,
        after,
        eventType: "PROVIDER_STATE_RECONCILED",
        idempotencyKey
      }, tx);
      return { applied: true, internalStatusChanged: previousStatus !== transition.status, previousStatus, status: transition.status };
    });
  }
}

function providerStatus(status: string) {
  const upper = status.toUpperCase();
  return ["CREATED", "AUTHENTICATED", "ACTIVE", "PENDING", "HALTED", "CANCELLED", "COMPLETED", "EXPIRED", "PAUSED"].includes(upper) ? upper : "UNKNOWN";
}

function internalTransition(status: string): { status: SubscriptionStatus; clearRecovery: boolean; suspended: boolean; reason: string | null } | null {
  switch (status) {
    case "active": return { status: "ACTIVE", clearRecovery: true, suspended: false, reason: null };
    case "pending": return { status: "PAST_DUE", clearRecovery: false, suspended: false, reason: null };
    case "halted": return { status: "SUSPENDED", clearRecovery: false, suspended: true, reason: "Provider payment retries exhausted" };
    case "cancelled": return { status: "CANCELLED", clearRecovery: false, suspended: false, reason: null };
    case "completed":
    case "expired": return { status: "EXPIRED", clearRecovery: false, suspended: false, reason: null };
    default: return null;
  }
}
