import { Prisma, VendorLedgerEntryType, VendorPaymentMethod } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export class VendorPaymentRepository {
  findVendor(tenantId: string, vendorId: string) {
    return prisma.vendor.findFirst({ where: { tenantId, id: vendorId, deletedAt: null, status: "ACTIVE" } });
  }

  list(tenantId: string, page = 1, pageSize = 50, vendorId?: string) {
    return prisma.vendorPayment.findMany({
      where: { tenantId, ...(vendorId ? { vendorId } : {}) },
      include: { vendor: true, paidByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } } },
      orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize
    });
  }

  createPaymentWithLedgerAndSummary(input: {
    tenantId: string;
    vendorId: string;
    amount: Prisma.Decimal;
    paymentMethod: VendorPaymentMethod;
    paymentDate: Date;
    paidByUserId: string;
    notes?: string;
    idempotencyKey?: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      if (input.idempotencyKey) {
        const existing = await tx.vendorPayment.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
        if (existing) return { payment: existing, reused: true };
      }

      const existingSummary = await tx.vendorAccountSummary.findFirst({ where: { tenantId: input.tenantId, vendorId: input.vendorId } });

      const payment = await tx.vendorPayment.create({
        data: {
          tenantId: input.tenantId,
          vendorId: input.vendorId,
          amount: input.amount,
          paymentMethod: input.paymentMethod,
          paymentDate: input.paymentDate,
          paidByUserId: input.paidByUserId,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey
        }
      });

      let nextBalance: Prisma.Decimal;
      if (existingSummary) {
        await tx.vendorAccountSummary.update({
          where: { id: existingSummary.id },
          data: {
            totalPaid: { increment: input.amount },
            currentOutstanding: { decrement: input.amount },
            lastPaymentDate: input.paymentDate
          }
        });
        const updatedSummary = await tx.vendorAccountSummary.findUniqueOrThrow({ where: { id: existingSummary.id } });
        nextBalance = updatedSummary.currentOutstanding;
      } else {
        const createdSummary = await tx.vendorAccountSummary.create({
          data: {
            tenantId: input.tenantId,
            vendorId: input.vendorId,
            totalPurchase: new Prisma.Decimal(0),
            totalPaid: input.amount,
            currentOutstanding: new Prisma.Decimal(0).sub(input.amount),
            lastPaymentDate: input.paymentDate
          }
        });
        nextBalance = createdSummary.currentOutstanding;
      }

      await tx.vendorLedger.create({
        data: {
          tenantId: input.tenantId,
          vendorId: input.vendorId,
          createdBy: input.paidByUserId,
          referenceId: payment.id,
          referenceType: "PAYMENT",
          entryType: VendorLedgerEntryType.PAYMENT,
          debit: new Prisma.Decimal(0),
          credit: input.amount,
          balanceAfter: nextBalance,
          notes: input.notes
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.paidByUserId,
          action: "VENDOR_PAYMENT_CREATED",
          entityType: "vendor_payment",
          entityId: payment.id,
          newValue: payment as never,
          ipAddress: input.ipAddress
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.paidByUserId,
          action: "VENDOR_LEDGER_UPDATED",
          entityType: "vendor",
          entityId: input.vendorId,
          newValue: { referenceId: payment.id, referenceType: "VENDOR_PAYMENT" } as never,
          ipAddress: input.ipAddress
        }
      });

      return { payment, reused: false };
    });
  }
}
