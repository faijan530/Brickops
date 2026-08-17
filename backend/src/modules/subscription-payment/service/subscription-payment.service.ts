import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { PlatformAdminAuditRepository } from "../../platform-admin/repository/platform-admin-audit.repository";

type Meta = { actorId: string; correlationId?: string; ipAddress?: string; userAgent?: string };

function iso(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function paymentSnapshot(payment: any) {
  return {
    id: payment.id,
    tenantId: payment.tenantId,
    subscriptionId: payment.subscriptionId,
    amount: Number(payment.amount),
    currency: payment.currency,
    paymentMethod: payment.paymentMethod,
    paymentDate: iso(payment.paymentDate),
    provider: payment.provider ?? null,
    providerReference: payment.providerReference ?? null,
    receiptReference: payment.receiptReference ?? null,
    status: payment.status,
    notes: payment.notes ?? null,
    reversedAt: iso(payment.reversedAt),
    reversalReason: payment.reversalReason ?? null
  };
}

export class SubscriptionPaymentService {
  private readonly audit = new PlatformAdminAuditRepository();

  async list(tenantId: string, input: { page?: number; pageSize?: number; status?: "RECORDED" | "CONFIRMED" | "REVERSED" }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const where = { tenantId, ...(input.status ? { status: input.status } : {}) };
    const [rows, total] = await Promise.all([
      prisma.subscriptionPayment.findMany({ where, orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }], skip: (page - 1) * pageSize, take: pageSize }),
      prisma.subscriptionPayment.count({ where })
    ]);
    return { rows: rows.map(paymentSnapshot), total, page, pageSize };
  }

  async record(tenantId: string, input: Meta & {
    amount: number;
    currency: string;
    paymentMethod: "UPI" | "BANK_TRANSFER" | "CASH" | "CHEQUE" | "ONLINE" | "OTHER";
    paymentDate: string;
    provider?: string;
    providerReference?: string;
    receiptReference?: string;
    status: "RECORDED" | "CONFIRMED";
    notes?: string;
    idempotencyKey: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.subscriptionPayment.findUnique({ where: { tenantId_idempotencyKey: { tenantId, idempotencyKey: input.idempotencyKey } } });
      if (existing) {
        const same =
          Number(existing.amount) === input.amount &&
          existing.currency === input.currency.toUpperCase() &&
          existing.paymentMethod === input.paymentMethod &&
          existing.paymentDate.toISOString() === new Date(input.paymentDate).toISOString() &&
          existing.provider === (input.provider ?? null) &&
          existing.providerReference === (input.providerReference ?? null) &&
          existing.receiptReference === (input.receiptReference ?? null) &&
          existing.status === input.status &&
          existing.notes === (input.notes ?? null);
        if (!same) throw new AppError("Idempotency key was reused with a different payment", 409, "SUBSCRIPTION_PAYMENT_IDEMPOTENCY_CONFLICT");
        return paymentSnapshot(existing);
      }
      const subscription = await tx.tenantSubscription.findUnique({ where: { tenantId } });
      if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
      const payment = await tx.subscriptionPayment.create({
        data: {
          tenantId,
          subscriptionId: subscription.id,
          amount: input.amount,
          currency: input.currency.toUpperCase(),
          paymentMethod: input.paymentMethod,
          paymentDate: new Date(input.paymentDate),
          provider: input.provider,
          providerReference: input.providerReference,
          receiptReference: input.receiptReference,
          status: input.status,
          recordedByPlatformAdminId: input.actorId,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey
        }
      });
      const snapshot = paymentSnapshot(payment);
      await tx.subscriptionEvent.create({
        data: {
          tenantId,
          subscriptionId: subscription.id,
          eventType: "SUBSCRIPTION_PAYMENT_RECORDED",
          metadata: snapshot as Prisma.InputJsonValue,
          actorPlatformAdminId: input.actorId,
          correlationId: input.correlationId,
          idempotencyKey: `payment:${input.idempotencyKey}`
        }
      });
      await this.audit.create({
        platformAdminId: input.actorId,
        tenantId,
        action: "SUBSCRIPTION_PAYMENT_RECORDED",
        entityType: "subscription_payment",
        entityId: payment.id,
        newValue: snapshot as Prisma.InputJsonValue,
        correlationId: input.correlationId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      }, tx);
      return snapshot;
    });
  }

  async reverse(tenantId: string, paymentId: string, input: Meta & { reason: string; idempotencyKey: string }) {
    return prisma.$transaction(async (tx) => {
      const eventKey = `payment-reversal:${input.idempotencyKey}`;
      const replay = await tx.subscriptionEvent.findUnique({ where: { tenantId_idempotencyKey: { tenantId, idempotencyKey: eventKey } } });
      if (replay) {
        const metadata = replay.metadata as { paymentId?: string } | null;
        if (replay.eventType !== "SUBSCRIPTION_PAYMENT_REVERSED" || metadata?.paymentId !== paymentId) {
          throw new AppError("Idempotency key was reused for another payment reversal", 409, "SUBSCRIPTION_PAYMENT_IDEMPOTENCY_CONFLICT");
        }
        const existing = await tx.subscriptionPayment.findFirst({ where: { id: paymentId, tenantId } });
        if (!existing) throw new AppError("Subscription payment not found", 404, "SUBSCRIPTION_PAYMENT_NOT_FOUND");
        return paymentSnapshot(existing);
      }

      const before = await tx.subscriptionPayment.findFirst({ where: { id: paymentId, tenantId } });
      if (!before) throw new AppError("Subscription payment not found", 404, "SUBSCRIPTION_PAYMENT_NOT_FOUND");
      if (before.status === "REVERSED") throw new AppError("Subscription payment is already reversed", 409, "SUBSCRIPTION_PAYMENT_ALREADY_REVERSED");
      const after = await tx.subscriptionPayment.update({
        where: { id: before.id },
        data: { status: "REVERSED", reversedAt: new Date(), reversedBy: input.actorId, reversalReason: input.reason }
      });
      await tx.subscriptionEvent.create({
        data: {
          tenantId,
          subscriptionId: before.subscriptionId,
          eventType: "SUBSCRIPTION_PAYMENT_REVERSED",
          metadata: { paymentId, previousStatus: before.status, amount: Number(before.amount) },
          reason: input.reason,
          actorPlatformAdminId: input.actorId,
          correlationId: input.correlationId,
          idempotencyKey: eventKey
        }
      });
      await this.audit.create({
        platformAdminId: input.actorId,
        tenantId,
        action: "SUBSCRIPTION_PAYMENT_REVERSED",
        entityType: "subscription_payment",
        entityId: paymentId,
        oldValue: paymentSnapshot(before) as Prisma.InputJsonValue,
        newValue: paymentSnapshot(after) as Prisma.InputJsonValue,
        reason: input.reason,
        correlationId: input.correlationId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      }, tx);
      return paymentSnapshot(after);
    });
  }
}
