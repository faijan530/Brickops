import { Prisma, VendorLedgerEntryType, VendorPaymentMethod } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";

export class VendorPaymentRepository {
  findVendor(tenantId: string, vendorId: string) {
    return prisma.vendor.findFirst({ where: { tenantId, id: vendorId, deletedAt: null, status: "ACTIVE" } });
  }

  findById(tenantId: string, id: string) {
    return prisma.vendorPayment.findFirst({
      where: { tenantId, id },
      include: { vendor: true, paidByUser: { select: { id: true, fullName: true } } }
    });
  }

  findPurchaseByKey(tenantId: string, key: string) {
    return prisma.materialPurchase.findFirst({
      where: { tenantId, idempotencyKey: key }
    });
  }

  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({
      where: { tenantId, userId },
      select: { plantId: true }
    });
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

  reverseWithFinancials(input: {
    tenantId: string;
    paymentId: string;
    userId: string;
    reason: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      // 1. Fetch payment
      const payment = await tx.vendorPayment.findFirst({
        where: { id: input.paymentId, tenantId: input.tenantId }
      });
      if (!payment) {
        throw new AppError("Vendor payment not found", 404, "VENDOR_PAYMENT_NOT_FOUND");
      }

      // 2. Recalculate Vendor Account Summary balance
      const summary = await tx.vendorAccountSummary.findFirst({
        where: { tenantId: input.tenantId, vendorId: payment.vendorId }
      });
      if (summary) {
        if (summary.totalPaid.sub(payment.amount).lt(0)) {
          throw new AppError("Cannot reverse payment: would result in negative total paid balance", 400, "VENDOR_PAYMENT_REVERSAL_INVALID_BALANCE");
        }
      }

      // 3. Revert linked purchase (if exists)
      let purchaseReverted = null;
      if (payment.idempotencyKey && payment.idempotencyKey.endsWith(":pay")) {
        const purchaseKey = payment.idempotencyKey.slice(0, -4);
        const purchase = await tx.materialPurchase.findFirst({
          where: { tenantId: input.tenantId, idempotencyKey: purchaseKey }
        });
        if (purchase) {
          purchaseReverted = purchase;
          if (purchase.paidAmount.sub(payment.amount).lt(0)) {
            throw new AppError("Cannot reverse payment: would result in negative purchase paid balance", 400, "VENDOR_PAYMENT_REVERSAL_INVALID_BALANCE");
          }
          await tx.materialPurchase.update({
            where: { id: purchase.id },
            data: {
              paidAmount: { decrement: payment.amount },
              dueAmount: { increment: payment.amount },
              paymentStatus: "DUE"
            }
          });
        }
      }

      // 4. Update vendor account summary dates and balances
      if (summary) {
        const latestPurchase = await tx.materialPurchase.findFirst({
          where: { tenantId: input.tenantId, vendorId: payment.vendorId },
          orderBy: { purchaseDate: "desc" }
        });
        const latestPayment = await tx.vendorPayment.findFirst({
          where: {
            tenantId: input.tenantId,
            vendorId: payment.vendorId,
            NOT: { id: payment.id }
          },
          orderBy: { paymentDate: "desc" }
        });

        await tx.vendorAccountSummary.update({
          where: { id: summary.id },
          data: {
            totalPaid: { decrement: payment.amount },
            currentOutstanding: { increment: payment.amount },
            lastPaymentDate: latestPayment ? latestPayment.paymentDate : null,
            lastPurchaseDate: latestPurchase ? latestPurchase.purchaseDate : null
          }
        });
      }

      // 5. Delete VendorLedger entry associated with the payment
      await tx.vendorLedger.deleteMany({
        where: {
          tenantId: input.tenantId,
          referenceType: "PAYMENT",
          referenceId: payment.id
        }
      });

      // 6. Delete Dashboard Cache
      await tx.dashboardCache.deleteMany({
        where: { tenantId: input.tenantId }
      });

      // 7. Delete the Vendor Payment record
      await tx.vendorPayment.delete({
        where: { id: payment.id }
      });

      // 8. Log the immutable audit log record
      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "VENDOR_PAYMENT_REVERSED",
          entityType: "vendor_payment",
          entityId: payment.id,
          oldValue: payment as never,
          newValue: {
            reason: input.reason,
            reversedBy: input.userId,
            timestamp: new Date(),
            linkedPurchaseId: purchaseReverted?.id ?? null
          } as never,
          ipAddress: input.ipAddress
        }
      });

      return { success: true };
    });
  }
}

