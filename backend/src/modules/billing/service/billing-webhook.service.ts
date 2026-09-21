import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { enqueueSubscriptionTransitionNotification } from "../../notifications/service/subscription-transition-notification";
import { RazorpayPaymentProvider } from "../provider/razorpay-payment.provider";
import { BillingChangeReconciliationService } from "./billing-change-reconciliation.service";
import { BillingService } from "./billing.service";

type WebhookInboxRow = {
  id: string;
  processingStatus: "RECEIVED" | "PROCESSED" | "DUPLICATE" | "FAILED";
  duplicateDeliveryCount: number;
};

type ProviderSubscriptionRow = {
  id: string;
  tenantId: string;
  subscriptionId: string;
  status: string;
  metadata: Record<string, unknown> | null;
};

type ProcessingFailure = { message: string; statusCode: number; code: string };

type PendingCheckoutRow = {
  id: string;
  status: string;
  providerPaymentId: string | null;
  providerSubscriptionId: string | null;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
  currency: string;
  totalDue: Prisma.Decimal;
  requestedPlanCode: string;
};

export class BillingWebhookService {
  private readonly provider = new RazorpayPaymentProvider();
  private readonly billing = new BillingService();
  private readonly changeReconciliation = new BillingChangeReconciliationService();

  async handleRazorpay(rawBody: Buffer, signature: string | undefined, eventIdHeader: string | undefined) {
    if (!signature) throw new AppError("Missing Razorpay webhook signature", 400, "BILLING_WEBHOOK_SIGNATURE_MISSING");
    if (!this.provider.verifyWebhook(rawBody, signature)) {
      throw new AppError("Invalid Razorpay webhook signature", 400, "BILLING_WEBHOOK_SIGNATURE_INVALID");
    }

    let parsed;
    try {
      parsed = this.provider.parseWebhook(rawBody);
    } catch {
      throw new AppError("Invalid Razorpay webhook payload", 400, "BILLING_WEBHOOK_PAYLOAD_INVALID");
    }

    const providerEventId = eventIdHeader?.trim() || parsed.providerEventId;
    if (!providerEventId) throw new AppError("Razorpay event id is missing", 400, "BILLING_WEBHOOK_EVENT_ID_MISSING");
    const lockKey = `billing-webhook:razorpay:${providerEventId}`;

    const transactionResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`);

      const existing = await tx.$queryRaw<WebhookInboxRow[]>(Prisma.sql`
        SELECT "id", "processingStatus", "duplicateDeliveryCount"
        FROM billing."PaymentWebhookEvent"
        WHERE "provider" = 'razorpay' AND "providerEventId" = ${providerEventId}
        FOR UPDATE
      `);

      let inboxId: string;
      if (existing[0]) {
        inboxId = existing[0].id;
        await tx.$executeRaw(Prisma.sql`
          UPDATE billing."PaymentWebhookEvent"
          SET "duplicateDeliveryCount" = "duplicateDeliveryCount" + 1,
              "lastReceivedAt" = CURRENT_TIMESTAMP
          WHERE "id" = ${inboxId}::uuid
        `);
        if (existing[0].processingStatus === "PROCESSED" || existing[0].processingStatus === "DUPLICATE") {
          return { response: { accepted: true, duplicate: true, eventType: parsed.eventType }, failure: null as ProcessingFailure | null };
        }
      } else {
        inboxId = randomUUID();
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO billing."PaymentWebhookEvent" (
            "id", "provider", "providerEventId", "eventType", "payload", "signatureVerified", "processingStatus",
            "duplicateDeliveryCount", "firstReceivedAt", "lastReceivedAt", "retryCount"
          ) VALUES (
            ${inboxId}::uuid, 'razorpay', ${providerEventId}, ${parsed.eventType}, CAST(${JSON.stringify(parsed.payload)} AS jsonb),
            true, 'RECEIVED', 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0
          )
        `);
      }

      try {
        const outcome = await this.processEvent({
          providerEventId,
          eventType: parsed.eventType,
          providerSubscriptionId: parsed.providerSubscriptionId ?? null,
          providerPaymentId: parsed.providerPaymentId ?? null,
          providerInvoiceId: parsed.providerInvoiceId ?? null,
          payload: parsed.payload
        });

        await tx.$executeRaw(Prisma.sql`
          UPDATE billing."PaymentWebhookEvent"
          SET "processingStatus" = 'PROCESSED', "processedAt" = CURRENT_TIMESTAMP, "errorCode" = NULL
          WHERE "id" = ${inboxId}::uuid
        `);
        return { response: { accepted: true, duplicate: false, eventType: parsed.eventType, outcome }, failure: null as ProcessingFailure | null };
      } catch (error) {
        const failure: ProcessingFailure = error instanceof AppError
          ? { message: error.message, statusCode: error.statusCode, code: error.code }
          : { message: "Razorpay webhook processing failed", statusCode: 500, code: "BILLING_WEBHOOK_PROCESSING_FAILED" };
        await tx.$executeRaw(Prisma.sql`
          UPDATE billing."PaymentWebhookEvent"
          SET "processingStatus" = 'FAILED', "errorCode" = ${failure.code}, "retryCount" = "retryCount" + 1
          WHERE "id" = ${inboxId}::uuid
        `);
        return { response: null, failure };
      }
    }, { timeout: 20_000 });

    if (transactionResult.failure) {
      throw new AppError(transactionResult.failure.message, transactionResult.failure.statusCode, transactionResult.failure.code);
    }
    return transactionResult.response;
  }

  private async processEvent(input: {
    providerEventId: string;
    eventType: string;
    providerSubscriptionId: string | null;
    providerPaymentId: string | null;
    providerInvoiceId: string | null;
    payload: Record<string, unknown>;
  }) {
    const subscriptionEntity = getEntity(input.payload, "subscription");
    const paymentEntity = getEntity(input.payload, "payment");
    const providerSubscriptionId = input.providerSubscriptionId ?? text(subscriptionEntity.id);
    const providerPaymentId = input.providerPaymentId ?? text(paymentEntity.id);
    const eventCreatedAt = unixDate((input.payload as any).created_at) ?? unixDate((input.payload as any).createdAt) ?? new Date();
    const currentStart = unixDate(subscriptionEntity.current_start);
    const currentEnd = unixDate(subscriptionEntity.current_end);
    const providerInvoiceId = input.providerInvoiceId ?? text(paymentEntity.invoice_id);

    if (input.eventType === "subscription.updated" && providerSubscriptionId) {
      const result = await this.changeReconciliation.reconcileProviderSubscriptionUpdated({
        provider: "razorpay",
        providerSubscriptionId,
        providerPlanId: text(subscriptionEntity.plan_id),
        hasScheduledChanges: Boolean(subscriptionEntity.has_scheduled_changes),
        currentStart,
        currentEnd,
        eventCreatedAt,
        providerEventId: input.providerEventId
      });
      return { kind: result.applied ? "PLAN_CHANGE_EFFECTIVE" : "PLAN_CHANGE_UPDATE_OBSERVED", result };
    }

    if (input.eventType === "subscription.cancelled" && providerSubscriptionId) {
      const result = await this.changeReconciliation.reconcileProviderSubscriptionCancelled({
        provider: "razorpay",
        providerSubscriptionId,
        eventCreatedAt,
        providerEventId: input.providerEventId
      });
      if (result.applied) return { kind: "CANCELLATION_TO_FREE_RECONCILED", result };
    }

    if (input.eventType === "subscription.charged") {
      if (!providerSubscriptionId || !providerPaymentId) {
        throw new AppError("Charged webhook is missing provider references", 400, "BILLING_WEBHOOK_REFERENCE_MISSING");
      }

      const pendingCheckout = await prisma.$queryRaw<PendingCheckoutRow[]>(Prisma.sql`
        SELECT
          c."id",
          c."status",
          c."providerPaymentId",
          c."providerSubscriptionId",
          c."billingCycle"::text AS "billingCycle",
          c."currency",
          c."totalDue",
          p."code" AS "requestedPlanCode"
        FROM billing."CheckoutSession" c
        JOIN public."SaasPlan" p ON p."id" = c."requestedPlanId"
        WHERE c."provider" = 'razorpay' AND c."providerSubscriptionId" = ${providerSubscriptionId}
        ORDER BY c."createdAt" DESC
        LIMIT 1
      `);
      const checkout = pendingCheckout[0];

      if (checkout && checkout.status !== "COMPLETED") {
        let result;
        const webhookPaymentSubscriptionId = text(paymentEntity.subscription_id);

        if (!webhookPaymentSubscriptionId) {
          // Razorpay may omit payment.subscription_id even for a valid subscription charge.
          // Re-fetch the payment server-to-server before deciding whether the invoice fallback is eligible.
          const payment = await this.provider.fetchPayment(providerPaymentId);
          if (payment.subscriptionId) {
            // Provider API has the canonical subscription reference after all; preserve the normal path.
            result = await this.billing.reconcileCheckoutPayment(providerSubscriptionId, providerPaymentId);
          } else {
            if (!payment.orderId || !payment.invoiceId || !checkout.providerSubscriptionId) {
              throw new AppError("Charged payment is missing invoice-backed reconciliation references", 409, "BILLING_PAYMENT_RECONCILIATION_FAILED", {
                userMessage: "Your payment is still being confirmed. Please refresh the billing status instead of paying again."
              });
            }
            if (checkout.billingCycle !== "MONTHLY" && checkout.billingCycle !== "YEARLY") {
              throw new AppError("Checkout billing cycle cannot be reconciled automatically", 409, "BILLING_PAYMENT_RECONCILIATION_FAILED");
            }

            result = await this.billing.reconcileCheckoutPaymentWithInvoice({
              checkoutId: checkout.id,
              providerPaymentId,
              providerOrderId: payment.orderId,
              providerInvoiceId: payment.invoiceId,
              providerSubscriptionId: checkout.providerSubscriptionId,
              expectedPlanCode: checkout.requestedPlanCode,
              expectedBillingCycle: checkout.billingCycle,
              expectedAmountMinor: Math.round(Number(checkout.totalDue) * 100),
              expectedCurrency: checkout.currency
            });
          }
        } else {
          // Existing behavior remains unchanged whenever Razorpay supplies payment.subscription_id.
          result = await this.billing.reconcileCheckoutPayment(providerSubscriptionId, providerPaymentId);
        }

        await this.applyLifecycle(providerSubscriptionId, "ACTIVE", input.eventType, input.providerEventId, eventCreatedAt, currentStart, currentEnd);
        return { kind: "CHECKOUT_RECONCILED", result };
      }
      if (checkout?.providerPaymentId === providerPaymentId) {
        await this.applyLifecycle(providerSubscriptionId, "ACTIVE", input.eventType, input.providerEventId, eventCreatedAt, currentStart, currentEnd);
        return { kind: "INITIAL_PAYMENT_ALREADY_CONFIRMED" };
      }

      const result = await this.billing.recordRecurringCharge({
        providerSubscriptionId,
        providerPaymentId,
        currentStart,
        currentEnd,
        providerInvoiceId
      });
      if (!result) throw new AppError("Provider subscription mapping is not ready", 409, "BILLING_PROVIDER_SUBSCRIPTION_NOT_FOUND");
      await this.applyLifecycle(providerSubscriptionId, "ACTIVE", input.eventType, input.providerEventId, eventCreatedAt, currentStart, currentEnd);
      return { kind: "RECURRING_CHARGE_RECONCILED", result };
    }

    if (!providerSubscriptionId) return { kind: "IGNORED_NO_SUBSCRIPTION_REFERENCE" };

    const lifecycle = lifecycleFor(input.eventType);
    if (!lifecycle) return { kind: "IGNORED_EVENT" };
    const applied = await this.applyLifecycle(providerSubscriptionId, lifecycle, input.eventType, input.providerEventId, eventCreatedAt, currentStart, currentEnd);
    return { kind: applied ? "LIFECYCLE_APPLIED" : "LIFECYCLE_IGNORED" };
  }

  private async applyLifecycle(
    providerSubscriptionId: string,
    lifecycle: "ACTIVE" | "PENDING" | "HALTED" | "CANCELLED" | "PAUSED" | "COMPLETED" | "AUTHENTICATED",
    eventType: string,
    providerEventId: string,
    eventCreatedAt: Date,
    currentStart: Date | null,
    currentEnd: Date | null
  ) {
    const rows = await prisma.$queryRaw<ProviderSubscriptionRow[]>(Prisma.sql`
      SELECT "id", "tenantId", "subscriptionId", "status", "metadata"
      FROM billing."ProviderSubscription"
      WHERE "provider" = 'razorpay' AND "providerSubscriptionId" = ${providerSubscriptionId}
      LIMIT 1
    `);
    const mapping = rows[0];
    if (!mapping) return false;

    return prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<ProviderSubscriptionRow[]>(Prisma.sql`
        SELECT "id", "tenantId", "subscriptionId", "status", "metadata"
        FROM billing."ProviderSubscription"
        WHERE "id" = ${mapping.id}::uuid AND "provider" = 'razorpay'
        FOR UPDATE
      `);
      const locked = lockedRows[0];
      if (!locked) return false;

      const lastEventAt = locked.metadata && typeof locked.metadata.lastWebhookCreatedAt === "string"
        ? new Date(locked.metadata.lastWebhookCreatedAt)
        : null;
      if (lastEventAt && !Number.isNaN(lastEventAt.getTime()) && eventCreatedAt.getTime() < lastEventAt.getTime()) return false;

      await tx.$executeRaw(Prisma.sql`
        UPDATE billing."ProviderSubscription"
        SET "status" = ${lifecycle},
            "currentStart" = COALESCE(${currentStart}, "currentStart"),
            "currentEnd" = COALESCE(${currentEnd}, "currentEnd"),
            "metadata" = COALESCE("metadata", '{}'::jsonb) || CAST(${JSON.stringify({ lastWebhookCreatedAt: eventCreatedAt.toISOString(), lastWebhookEvent: eventType, lastProviderEventId: providerEventId })} AS jsonb),
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${locked.id}::uuid AND "provider" = 'razorpay'
      `);

      const subscription = await tx.tenantSubscription.findUnique({ where: { tenantId: locked.tenantId } });
      if (!subscription) return false;
      const next = internalLifecycle(lifecycle);
      const after = next
        ? await tx.tenantSubscription.update({
            where: { tenantId: locked.tenantId },
            data: {
              status: next.status,
              currentPeriodStart: currentStart ?? undefined,
              currentPeriodEnd: currentEnd ?? undefined,
              graceEndsAt: next.clearRecovery ? null : undefined,
              suspendedAt: next.suspended ? eventCreatedAt : next.clearRecovery ? null : undefined,
              suspensionReason: next.suspended ? next.reason : next.clearRecovery ? null : undefined,
              cancelledAt: next.cancelled ? eventCreatedAt : undefined
            }
          })
        : subscription;

      const notificationIdempotencyKey = `provider-event-razorpay-${providerEventId}`;
      await tx.subscriptionEvent.upsert({
        where: { tenantId_idempotencyKey: { tenantId: locked.tenantId, idempotencyKey: notificationIdempotencyKey } },
        create: {
          tenantId: locked.tenantId,
          subscriptionId: locked.subscriptionId,
          eventType: `PROVIDER_${eventType.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`,
          previousStatus: subscription.status,
          newStatus: next?.status ?? subscription.status,
          reason: `Razorpay subscription lifecycle event: ${eventType}`,
          idempotencyKey: notificationIdempotencyKey,
          metadata: { provider: "razorpay", providerSubscriptionId, providerStatus: lifecycle, eventCreatedAt: eventCreatedAt.toISOString() }
        },
        update: {}
      });

      if (next) {
        await enqueueSubscriptionTransitionNotification({
          before: subscription,
          after,
          eventType: `PROVIDER_${eventType.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`,
          idempotencyKey: notificationIdempotencyKey
        }, tx);
      }
      return true;
    });
  }
}

function getEntity(payload: Record<string, unknown>, key: string): Record<string, any> {
  const wrapper = (payload as any)?.payload?.[key] ?? (payload as any)?.[key];
  const entity = wrapper?.entity ?? wrapper;
  return entity && typeof entity === "object" ? entity : {};
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function unixDate(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return new Date(value * 1000);
  if (typeof value === "string" && /^\d+$/.test(value)) return new Date(Number(value) * 1000);
  return null;
}

function lifecycleFor(eventType: string) {
  switch (eventType) {
    case "subscription.authenticated": return "AUTHENTICATED" as const;
    case "subscription.activated":
    case "subscription.resumed": return "ACTIVE" as const;
    case "subscription.pending": return "PENDING" as const;
    case "subscription.halted": return "HALTED" as const;
    case "subscription.cancelled": return "CANCELLED" as const;
    case "subscription.paused": return "PAUSED" as const;
    case "subscription.completed": return "COMPLETED" as const;
    default: return null;
  }
}

function internalLifecycle(lifecycle: "ACTIVE" | "PENDING" | "HALTED" | "CANCELLED" | "PAUSED" | "COMPLETED" | "AUTHENTICATED") {
  switch (lifecycle) {
    case "ACTIVE": return { status: "ACTIVE" as const, clearRecovery: true, suspended: false, cancelled: false, reason: null };
    case "PENDING": return { status: "PAST_DUE" as const, clearRecovery: false, suspended: false, cancelled: false, reason: null };
    case "HALTED": return { status: "SUSPENDED" as const, clearRecovery: false, suspended: true, cancelled: false, reason: "Provider payment retries exhausted" };
    case "PAUSED": return { status: "SUSPENDED" as const, clearRecovery: false, suspended: true, cancelled: false, reason: "Provider subscription paused" };
    case "CANCELLED": return { status: "CANCELLED" as const, clearRecovery: false, suspended: false, cancelled: true, reason: null };
    case "COMPLETED": return { status: "EXPIRED" as const, clearRecovery: false, suspended: false, cancelled: false, reason: null };
    case "AUTHENTICATED": return null;
  }
}
