import { Prisma, type SaasBillingCycle, type SubscriptionStatus } from "@prisma/client";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { resolveEffectiveSubscriptionStatus, SubscriptionAccessService } from "../../../core/subscription/subscription-access.service";
import { PlatformAdminAuditRepository } from "../../platform-admin/repository/platform-admin-audit.repository";
import { enqueueSubscriptionTransitionNotification } from "../../notifications/service/subscription-transition-notification";

const DAY_MS = 24 * 60 * 60 * 1000;

type Meta = { actorId: string; reason: string; idempotencyKey: string; correlationId?: string; ipAddress?: string; userAgent?: string };
type ActivePriceCycleRow = { billingCycle: SaasBillingCycle };

function addCycle(start: Date, cycle: SaasBillingCycle, customEnd?: string) {
  if (cycle === "CUSTOM") {
    if (!customEnd) throw new AppError("currentPeriodEnd is required for a CUSTOM plan", 400, "SUBSCRIPTION_PERIOD_END_REQUIRED");
    const end = new Date(customEnd);
    if (Number.isNaN(end.getTime()) || end <= start) throw new AppError("currentPeriodEnd must be after the period start", 400, "SUBSCRIPTION_PERIOD_INVALID");
    return end;
  }
  const end = new Date(start);
  if (cycle === "MONTHLY") end.setUTCMonth(end.getUTCMonth() + 1);
  else end.setUTCFullYear(end.getUTCFullYear() + 1);
  return end;
}

function resumableStatus(subscription: {
  trialStartedAt: Date | null;
  trialEndsAt: Date | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  graceEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
}, now = new Date()): SubscriptionStatus {
  if (subscription.trialStartedAt && !subscription.currentPeriodStart) {
    if (!subscription.trialEndsAt || now.getTime() >= subscription.trialEndsAt.getTime()) {
      throw new AppError("Expired trial cannot be reactivated", 409, "TRIAL_REACTIVATION_EXPIRED", {
        userMessage: "This trial has already ended. Activate a paid subscription instead of reactivating the expired trial."
      });
    }
    return "TRIAL";
  }

  if (subscription.currentPeriodEnd) {
    if (subscription.cancelAtPeriodEnd && now.getTime() >= subscription.currentPeriodEnd.getTime()) {
      throw new AppError("Cancelled paid period cannot be reactivated", 409, "SUBSCRIPTION_REACTIVATION_CANCELLED", {
        userMessage: "This subscription reached its scheduled cancellation boundary. Activate a new paid period instead of reactivating it."
      });
    }
    if (now.getTime() < subscription.currentPeriodEnd.getTime()) return "ACTIVE";
    const graceEndsAt = subscription.graceEndsAt ?? new Date(subscription.currentPeriodEnd.getTime() + config.SUBSCRIPTION_GRACE_DAYS * DAY_MS);
    if (now.getTime() <= graceEndsAt.getTime()) return "GRACE";
    throw new AppError("Expired paid period cannot be reactivated", 409, "SUBSCRIPTION_REACTIVATION_EXPIRED", {
      userMessage: "This paid subscription period has ended. Renew or activate a valid paid period instead of reactivating it."
    });
  }

  if (subscription.currentPeriodStart) return "ACTIVE";
  throw new AppError("Subscription has no resumable access period", 409, "SUBSCRIPTION_REACTIVATION_INVALID");
}

function snapshot(row: any) {
  return {
    id: row.id,
    tenantId: row.tenantId,
    planId: row.planId,
    planCode: row.plan?.code,
    status: row.status,
    trialStartedAt: row.trialStartedAt,
    trialEndsAt: row.trialEndsAt,
    currentPeriodStart: row.currentPeriodStart,
    currentPeriodEnd: row.currentPeriodEnd,
    graceEndsAt: row.graceEndsAt,
    cancelAtPeriodEnd: row.cancelAtPeriodEnd,
    cancelledAt: row.cancelledAt,
    suspendedAt: row.suspendedAt,
    suspensionReason: row.suspensionReason
  };
}

export class SubscriptionAdminService {
  private readonly access = new SubscriptionAccessService();
  private readonly audit = new PlatformAdminAuditRepository();

  async get(tenantId: string) {
    const subscription = await this.access.getEffectiveSubscription(tenantId);
    const [events, payments, providerRows] = await Promise.all([
      prisma.subscriptionEvent.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: 100 }),
      prisma.subscriptionPayment.findMany({ where: { tenantId }, orderBy: { paymentDate: "desc" }, take: 100 }),
      prisma.$queryRaw<Array<{ billingCycle: SaasBillingCycle; amount: Prisma.Decimal; currency: string; priceVersionId: string }>>(Prisma.sql`
        SELECT pv."billingCycle", pv."amount", pv."currency", ps."priceVersionId"
        FROM billing."ProviderSubscription" ps
        JOIN billing."SaasPriceVersion" pv ON pv."id" = ps."priceVersionId"
        WHERE ps."tenantId" = ${tenantId}::uuid AND ps."subscriptionId" = ${subscription.id}::uuid
        ORDER BY ps."updatedAt" DESC LIMIT 1
      `)
    ]);
    const providerPrice = providerRows[0] ?? null;
    return {
      ...subscription,
      plan: {
        ...subscription.plan,
        billingCycle: providerPrice?.billingCycle ?? subscription.plan.billingCycle,
        price: providerPrice ? Number(providerPrice.amount) : Number(subscription.plan.price),
        currency: providerPrice?.currency ?? subscription.plan.currency,
        priceVersionId: providerPrice?.priceVersionId ?? null
      },
      events,
      payments: payments.map((payment) => ({ ...payment, amount: Number(payment.amount) }))
    };
  }

  private async replay(tx: Prisma.TransactionClient, tenantId: string, key: string, eventType: string) {
    const event = await tx.subscriptionEvent.findUnique({ where: { tenantId_idempotencyKey: { tenantId, idempotencyKey: key } } });
    if (!event) return null;
    if (event.eventType !== eventType) throw new AppError("Idempotency key was already used for another subscription action", 409, "SUBSCRIPTION_IDEMPOTENCY_CONFLICT");
    return tx.tenantSubscription.findUnique({ where: { tenantId }, include: { plan: true } });
  }

  private async base(tx: Prisma.TransactionClient, tenantId: string) {
    const subscription = await tx.tenantSubscription.findUnique({ where: { tenantId }, include: { plan: true } });
    if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
    return subscription;
  }

  private async activePlan(tx: Prisma.TransactionClient, planId: string) {
    const plan = await tx.saasPlan.findFirst({ where: { id: planId, status: "ACTIVE" } });
    if (!plan) throw new AppError("Active SaaS plan not found", 404, "SAAS_PLAN_NOT_FOUND");
    if (plan.code === "FREE") {
      throw new AppError("Historical FREE plan cannot be activated", 409, "FREE_PLAN_RETIRED", {
        userMessage: "FREE is retained only for historical records and cannot be assigned to a tenant."
      });
    }
    if (plan.code === "LEGACY") {
      throw new AppError("Legacy migration plan cannot be assigned", 409, "LEGACY_PLAN_PROTECTED", {
        userMessage: "The Legacy migration plan is retained only for grandfathered records and cannot be assigned to a new subscription."
      });
    }

    const activePriceCycles = await tx.$queryRaw<ActivePriceCycleRow[]>(Prisma.sql`
      SELECT DISTINCT "billingCycle"
      FROM billing."SaasPriceVersion"
      WHERE "planId" = ${planId}::uuid
        AND "validFrom" <= CURRENT_TIMESTAMP
        AND ("validTo" IS NULL OR "validTo" > CURRENT_TIMESTAMP)
      ORDER BY "billingCycle"
    `);

    if (activePriceCycles.length > 1) {
      throw new AppError("Manual subscription activation is ambiguous for a multi-cycle plan", 409, "SUBSCRIPTION_SELF_SERVE_REQUIRED", {
        userMessage: "This plan currently offers more than one billing cycle. Use the customer's self-serve checkout or plan-change flow so the exact monthly/yearly price and provider mandate are recorded correctly."
      });
    }

    return {
      ...plan,
      billingCycle: activePriceCycles[0]?.billingCycle ?? plan.billingCycle
    };
  }

  private async eventAndAudit(tx: Prisma.TransactionClient, before: any, after: any, eventType: string, meta: Meta, metadata?: Prisma.InputJsonValue) {
    await tx.subscriptionEvent.create({
      data: {
        tenantId: after.tenantId,
        subscriptionId: after.id,
        eventType,
        previousStatus: before.status,
        newStatus: after.status,
        metadata,
        reason: meta.reason,
        idempotencyKey: meta.idempotencyKey,
        actorPlatformAdminId: meta.actorId,
        correlationId: meta.correlationId
      }
    });
    await this.audit.create({
      platformAdminId: meta.actorId,
      tenantId: after.tenantId,
      action: eventType,
      entityType: "tenant_subscription",
      entityId: after.id,
      oldValue: snapshot(before) as Prisma.InputJsonValue,
      newValue: snapshot(after) as Prisma.InputJsonValue,
      reason: meta.reason,
      correlationId: meta.correlationId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent
    }, tx);

    await enqueueSubscriptionTransitionNotification({
      before,
      after,
      eventType,
      idempotencyKey: meta.idempotencyKey
    }, tx);
  }

  async activate(tenantId: string, input: Meta & { planId: string; currentPeriodEnd?: string }) {
    return prisma.$transaction(async (tx) => {
      const replay = await this.replay(tx, tenantId, input.idempotencyKey, "SUBSCRIPTION_ACTIVATED");
      if (replay) return replay;
      const before = await this.base(tx, tenantId);
      if (before.status === "ACTIVE") throw new AppError("Subscription is already active; use renew or change plan on renewal", 409, "SUBSCRIPTION_ALREADY_ACTIVE");
      const plan = await this.activePlan(tx, input.planId);
      const now = new Date();
      const currentPeriodEnd = addCycle(now, plan.billingCycle, input.currentPeriodEnd);
      const after = await tx.tenantSubscription.update({
        where: { tenantId },
        data: { planId: plan.id, status: "ACTIVE", currentPeriodStart: now, currentPeriodEnd, graceEndsAt: null, cancelAtPeriodEnd: false, cancelledAt: null, suspendedAt: null, suspensionReason: null },
        include: { plan: true }
      });
      await this.eventAndAudit(tx, before, after, "SUBSCRIPTION_ACTIVATED", input, { planCode: plan.code, billingCycle: plan.billingCycle, currentPeriodEnd: currentPeriodEnd.toISOString() });
      return after;
    });
  }

  async renew(tenantId: string, input: Meta & { planId?: string; currentPeriodEnd?: string }) {
    return prisma.$transaction(async (tx) => {
      const replay = await this.replay(tx, tenantId, input.idempotencyKey, "SUBSCRIPTION_RENEWED");
      if (replay) return replay;
      const before = await this.base(tx, tenantId);
      if (!["ACTIVE", "PAST_DUE", "GRACE"].includes(before.status)) throw new AppError("Subscription cannot be renewed from its current status", 409, "SUBSCRIPTION_TRANSITION_INVALID");
      const plan = await this.activePlan(tx, input.planId ?? before.planId);
      const now = new Date();
      const start = before.currentPeriodEnd && before.currentPeriodEnd > now ? before.currentPeriodEnd : now;
      const currentPeriodEnd = addCycle(start, plan.billingCycle, input.currentPeriodEnd);
      const after = await tx.tenantSubscription.update({
        where: { tenantId },
        data: { planId: plan.id, status: "ACTIVE", currentPeriodStart: start, currentPeriodEnd, graceEndsAt: null, cancelAtPeriodEnd: false, cancelledAt: null },
        include: { plan: true }
      });
      await this.eventAndAudit(tx, before, after, "SUBSCRIPTION_RENEWED", input, { planCode: plan.code, billingCycle: plan.billingCycle, currentPeriodStart: start.toISOString(), currentPeriodEnd: currentPeriodEnd.toISOString() });
      return after;
    });
  }

  async extendTrial(tenantId: string, input: Meta & { days: number }) {
    return prisma.$transaction(async (tx) => {
      const replay = await this.replay(tx, tenantId, input.idempotencyKey, "TRIAL_EXTENDED");
      if (replay) return replay;
      const before = await this.base(tx, tenantId);
      if (before.status !== "TRIAL" || !before.trialStartedAt || !before.trialEndsAt || new Date().getTime() >= before.trialEndsAt.getTime()) {
        throw new AppError("Only an unexpired trial can be extended", 409, "TRIAL_EXTENSION_INVALID");
      }
      const baseline = new Date(before.trialStartedAt.getTime() + before.plan.trialDays * DAY_MS);
      const maximum = new Date(baseline.getTime() + config.SUBSCRIPTION_TRIAL_MAX_EXTENSION_DAYS * DAY_MS);
      const trialEndsAt = new Date(before.trialEndsAt.getTime() + input.days * DAY_MS);
      if (trialEndsAt > maximum) throw new AppError("Trial extension exceeds the configured maximum", 409, "TRIAL_EXTENSION_LIMIT_EXCEEDED");
      const after = await tx.tenantSubscription.update({ where: { tenantId }, data: { trialEndsAt }, include: { plan: true } });
      await this.eventAndAudit(tx, before, after, "TRIAL_EXTENDED", input, { days: input.days, trialEndsAt: trialEndsAt.toISOString() });
      return after;
    });
  }

  async suspend(tenantId: string, input: Meta) {
    return prisma.$transaction(async (tx) => {
      const replay = await this.replay(tx, tenantId, input.idempotencyKey, "SUBSCRIPTION_SUSPENDED");
      if (replay) return replay;
      const before = await this.base(tx, tenantId);
      const effectiveStatus = resolveEffectiveSubscriptionStatus(before);
      if (!["TRIAL", "ACTIVE", "PAST_DUE", "GRACE"].includes(effectiveStatus)) {
        throw new AppError("Subscription cannot be suspended from its effective status", 409, "SUBSCRIPTION_TRANSITION_INVALID", {
          userMessage: "This subscription has already ended or is not currently suspendable."
        });
      }
      const after = await tx.tenantSubscription.update({ where: { tenantId }, data: { status: "SUSPENDED", suspendedAt: new Date(), suspensionReason: input.reason }, include: { plan: true } });
      await this.eventAndAudit(tx, before, after, "SUBSCRIPTION_SUSPENDED", input, { effectiveStatusBeforeSuspend: effectiveStatus });
      return after;
    });
  }

  async reactivate(tenantId: string, input: Meta) {
    return prisma.$transaction(async (tx) => {
      const replay = await this.replay(tx, tenantId, input.idempotencyKey, "SUBSCRIPTION_REACTIVATED");
      if (replay) return replay;
      const before = await this.base(tx, tenantId);
      if (before.status !== "SUSPENDED") throw new AppError("Only a suspended subscription can be reactivated", 409, "SUBSCRIPTION_TRANSITION_INVALID");
      const status = resumableStatus(before);
      const after = await tx.tenantSubscription.update({ where: { tenantId }, data: { status, suspendedAt: null, suspensionReason: null }, include: { plan: true } });
      await this.eventAndAudit(tx, before, after, "SUBSCRIPTION_REACTIVATED", input, { resumedStatus: status });
      return after;
    });
  }

  async cancel(tenantId: string, input: Meta & { atPeriodEnd: boolean }) {
    const eventType = input.atPeriodEnd ? "SUBSCRIPTION_CANCEL_SCHEDULED" : "SUBSCRIPTION_CANCELLED";
    return prisma.$transaction(async (tx) => {
      const replay = await this.replay(tx, tenantId, input.idempotencyKey, eventType);
      if (replay) return replay;
      const before = await this.base(tx, tenantId);
      if (before.status === "CANCELLED") throw new AppError("Subscription is already cancelled", 409, "SUBSCRIPTION_ALREADY_CANCELLED");
      if (input.atPeriodEnd && !before.currentPeriodEnd) throw new AppError("Period-end cancellation requires a paid subscription period", 409, "SUBSCRIPTION_PERIOD_REQUIRED");
      const after = await tx.tenantSubscription.update({
        where: { tenantId },
        data: input.atPeriodEnd ? { cancelAtPeriodEnd: true } : { status: "CANCELLED", cancelledAt: new Date(), cancelAtPeriodEnd: false },
        include: { plan: true }
      });
      await this.eventAndAudit(tx, before, after, eventType, input, { atPeriodEnd: input.atPeriodEnd });
      return after;
    });
  }
}