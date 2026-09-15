import { Prisma, VendorLedgerEntryType, VendorPaymentMethod, CashierLedgerTransactionType, CashierLedgerStatus, PaymentPurpose } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { reconcileVendorAccountSummaryTx } from "../../vendor-summary/service/reconciliation";

export class VendorPaymentRepository {
  findVendor(tenantId: string, vendorId: string) {
    return prisma.vendor.findFirst({ where: { tenantId, id: vendorId, deletedAt: null, status: "ACTIVE" } });
  }

  findById(tenantId: string, id: string) {
    return prisma.vendorPayment.findFirst({
      where: { tenantId, id },
      include: {
        vendor: true,
        paidByUser: { select: { id: true, fullName: true } },
        cashier: { include: { user: { select: { id: true, fullName: true } } } }
      }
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
      include: {
        vendor: true,
        paidByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } },
        cashier: { include: { user: { select: { id: true, fullName: true } } } }
      },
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
    cashierId?: string;
    plantId?: string;
    purpose?: PaymentPurpose;
  }) {
    return prisma.$transaction(async (tx) => {
      return this.createPaymentWithLedgerAndSummaryTx(tx, input);
    }, { maxWait: 10000, timeout: 20000 });
  }

  async createPaymentWithLedgerAndSummaryTx(
    tx: Prisma.TransactionClient,
    input: {
      tenantId: string;
      vendorId: string;
      amount: Prisma.Decimal;
      paymentMethod: VendorPaymentMethod;
      paymentDate: Date;
      paidByUserId: string;
      notes?: string;
      idempotencyKey?: string;
      ipAddress?: string;
      cashierId?: string;
      plantId?: string;
      purpose?: PaymentPurpose;
    }
  ) {
    if (input.idempotencyKey) {
      const existing = await tx.vendorPayment.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existing) return { payment: existing, reused: true };
    }

    // Backend verification of cashier selection rules if cashierId is provided
    let cashier = null;
    if (input.cashierId) {
      cashier = await tx.cashier.findFirst({
        where: {
          tenantId: input.tenantId,
          id: input.cashierId,
          isActive: true
        },
        include: {
          user: true
        }
      });

      if (!cashier) {
        throw new AppError("Active cashier not found", 404, "CASHIER_NOT_FOUND");
      }

      if (!cashier.user || cashier.user.deletedAt !== null || cashier.user.status !== "ACTIVE") {
        throw new AppError("Cashier user is inactive or deleted", 400, "CASHIER_USER_INACTIVE");
      }

      if (input.plantId && cashier.plantId !== input.plantId) {
        throw new AppError("Selected cashier is not assigned to the resolved plant", 400, "CASHIER_PLANT_MISMATCH");
      }

      // Verify current user has access to cashier's plant
      const userPlant = await tx.userPlant.findFirst({
        where: {
          tenantId: input.tenantId,
          userId: input.paidByUserId,
          plantId: cashier.plantId,
          isActive: true
        }
      });
      if (!userPlant) {
        throw new AppError("You do not have access to this cashier's plant", 403, "PLANT_ACCESS_FORBIDDEN");
      }
    }

    let existingSummary = await tx.vendorAccountSummary.findFirst({ where: { tenantId: input.tenantId, vendorId: input.vendorId } });
    if (existingSummary) {
      await tx.$executeRaw`SELECT id FROM "VendorAccountSummary" WHERE id = ${existingSummary.id}::uuid FOR UPDATE`;
      const lockedSummary = await tx.vendorAccountSummary.findUnique({ where: { id: existingSummary.id } });
      if (lockedSummary) existingSummary = lockedSummary;
    }

    const purpose = input.purpose ?? PaymentPurpose.AUTO;
    const currentOutstandingVal = existingSummary ? Prisma.Decimal.max(new Prisma.Decimal(0), existingSummary.currentOutstanding) : new Prisma.Decimal(0);
    let appliedToOutstanding = new Prisma.Decimal(0);
    let advanceCreated = new Prisma.Decimal(0);

    if (purpose === PaymentPurpose.ADVANCE) {
      appliedToOutstanding = new Prisma.Decimal(0);
      advanceCreated = input.amount;
    } else {
      appliedToOutstanding = Prisma.Decimal.min(input.amount, currentOutstandingVal);
      advanceCreated = input.amount.sub(appliedToOutstanding);
    }

    const payment = await tx.vendorPayment.create({
      data: {
        tenantId: input.tenantId,
        vendorId: input.vendorId,
        amount: input.amount,
        paymentMethod: input.paymentMethod,
        paymentDate: input.paymentDate,
        paidByUserId: input.paidByUserId,
        notes: input.notes,
        idempotencyKey: input.idempotencyKey,
        cashierId: input.cashierId || null,
        plantId: input.plantId || null,
        purpose,
        appliedToOutstanding,
        advanceCreated
      }
    });

    let nextBalance: Prisma.Decimal;
    if (existingSummary) {
      await tx.vendorAccountSummary.update({
        where: { id: existingSummary.id },
        data: {
          totalPaid: { increment: input.amount },
          currentOutstanding: { decrement: appliedToOutstanding },
          availableAdvance: { increment: advanceCreated },
          lastPaymentDate: input.paymentDate
        }
      });
      const updatedSummary = await tx.vendorAccountSummary.findUniqueOrThrow({ where: { id: existingSummary.id } });
      nextBalance = updatedSummary.currentOutstanding;
    } else {
      try {
        const createdSummary = await tx.vendorAccountSummary.create({
          data: {
            tenantId: input.tenantId,
            vendorId: input.vendorId,
            totalPurchase: new Prisma.Decimal(0),
            totalPaid: input.amount,
            currentOutstanding: new Prisma.Decimal(0).sub(appliedToOutstanding),
            availableAdvance: advanceCreated,
            lastPaymentDate: input.paymentDate
          }
        });
        nextBalance = createdSummary.currentOutstanding;
      } catch (error) {
        const known = error as Prisma.PrismaClientKnownRequestError;
        if (known.code !== "P2002") throw error;
        const fallbackSummary = await tx.vendorAccountSummary.findFirstOrThrow({ where: { tenantId: input.tenantId, vendorId: input.vendorId } });
        const updatedSummary = await tx.vendorAccountSummary.update({
          where: { id: fallbackSummary.id },
          data: {
            totalPaid: { increment: input.amount },
            currentOutstanding: { decrement: appliedToOutstanding },
            availableAdvance: { increment: advanceCreated },
            lastPaymentDate: input.paymentDate
          }
        });
        nextBalance = updatedSummary.currentOutstanding;
      }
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

    if (cashier) {
      await tx.cashierLedger.create({
        data: {
          tenantId: input.tenantId,
          plantId: cashier.plantId,
          cashierId: cashier.id,
          transactionType: CashierLedgerTransactionType.VENDOR_PAYMENT,
          referenceType: "VENDOR_PAYMENT",
          referenceId: payment.id,
          creditAmount: new Prisma.Decimal(0),
          debitAmount: input.amount,
          transactionDate: input.paymentDate,
          status: CashierLedgerStatus.ACTIVE,
          remarks: input.notes ?? `Vendor Payment: ${payment.id}`,
          createdBy: input.paidByUserId,
          idempotencyKey: `${input.tenantId}:VENDOR_PAYMENT:${payment.id}:POST`
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.paidByUserId,
          action: "VENDOR_PAYMENT_CASHIER_DEBIT_POSTED",
          entityType: "cashier_ledger",
          entityId: cashier.id,
          newValue: {
            vendorPaymentId: payment.id,
            vendorId: input.vendorId,
            cashierId: cashier.id,
            amount: input.amount.toString(),
            paymentMethod: input.paymentMethod,
            plantId: cashier.plantId
          } as never,
          ipAddress: input.ipAddress
        }
      });
    }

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

      const paymentLedger = await tx.vendorLedger.findFirst({
        where: {
          tenantId: input.tenantId,
          vendorId: payment.vendorId,
          referenceType: "PAYMENT",
          referenceId: payment.id
        }
      });

      let effectiveAppliedToOutstanding = payment.appliedToOutstanding;
      let effectiveAdvanceCreated = payment.advanceCreated;
      if (payment.purpose === PaymentPurpose.ADVANCE) {
        effectiveAppliedToOutstanding = new Prisma.Decimal(0);
        effectiveAdvanceCreated = payment.amount;
      } else if (effectiveAppliedToOutstanding.eq(0) && effectiveAdvanceCreated.eq(0) && paymentLedger) {
        const outstandingBeforePayment = paymentLedger.balanceAfter.add(payment.amount);
        effectiveAppliedToOutstanding = Prisma.Decimal.min(payment.amount, Prisma.Decimal.max(new Prisma.Decimal(0), outstandingBeforePayment));
        effectiveAdvanceCreated = payment.amount.sub(effectiveAppliedToOutstanding);
      }

      // 2. Recalculate Vendor Account Summary balance
      const summary = await tx.vendorAccountSummary.findFirst({
        where: { tenantId: input.tenantId, vendorId: payment.vendorId }
      });
      if (summary) {
        if (summary.totalPaid.sub(payment.amount).lt(0)) {
          throw new AppError("Cannot reverse payment: would result in negative total paid balance", 400, "VENDOR_PAYMENT_REVERSAL_INVALID_BALANCE");
        }
        if (effectiveAdvanceCreated.gt(0) && summary.availableAdvance.lt(effectiveAdvanceCreated)) {
          throw new AppError("Some of this advance has already been used. Reverse the related advance settlements first.", 400, "VENDOR_PAYMENT_ADVANCE_CONSUMED");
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
            currentOutstanding: { increment: effectiveAppliedToOutstanding },
            availableAdvance: { decrement: effectiveAdvanceCreated },
            lastPaymentDate: latestPayment ? latestPayment.paymentDate : null,
            lastPurchaseDate: latestPurchase ? latestPurchase.purchaseDate : null
          }
        });
      }

      // 4.5 Cashier Ledger Reversal
      if (payment.cashierId) {
        const cashierLedgerEntry = await tx.cashierLedger.findFirst({
          where: {
            tenantId: input.tenantId,
            cashierId: payment.cashierId,
            referenceType: "VENDOR_PAYMENT",
            referenceId: payment.id,
            status: CashierLedgerStatus.ACTIVE
          }
        });

        if (cashierLedgerEntry) {
          // Verify no previous reversal exists for this payment.id
          const existingReversal = await tx.cashierLedger.findFirst({
            where: {
              tenantId: input.tenantId,
              cashierId: payment.cashierId,
              transactionType: CashierLedgerTransactionType.VENDOR_PAYMENT_REVERSAL,
              referenceType: "VENDOR_PAYMENT",
              referenceId: payment.id
            }
          });

          if (existingReversal) {
            throw new AppError("Cashier transaction already reversed", 409, "CASHIER_TRANSACTION_ALREADY_REVERSED");
          }

          // Mark the original entry as REVERSED
          await tx.cashierLedger.update({
            where: { id: cashierLedgerEntry.id },
            data: { status: CashierLedgerStatus.REVERSED }
          });

          // Create the credit reversal entry
          await tx.cashierLedger.create({
            data: {
              tenantId: input.tenantId,
              plantId: cashierLedgerEntry.plantId,
              cashierId: payment.cashierId,
              transactionType: CashierLedgerTransactionType.VENDOR_PAYMENT_REVERSAL,
              referenceType: "VENDOR_PAYMENT",
              referenceId: payment.id,
              creditAmount: cashierLedgerEntry.debitAmount,
              debitAmount: new Prisma.Decimal(0),
              transactionDate: new Date(),
              status: CashierLedgerStatus.REVERSED,
              remarks: `Vendor payment reversal: ${input.reason}`,
              createdBy: input.userId,
              reversalOfLedgerId: cashierLedgerEntry.id,
              idempotencyKey: `${input.tenantId}:VENDOR_PAYMENT:${payment.id}:REVERSE`
            }
          });

          // Create audit log for cashier reversal
          await tx.auditLog.create({
            data: {
              tenantId: input.tenantId,
              userId: input.userId,
              action: "VENDOR_PAYMENT_CASHIER_REVERSAL_POSTED",
              entityType: "cashier_ledger",
              entityId: payment.cashierId,
              newValue: {
                vendorPaymentId: payment.id,
                vendorId: payment.vendorId,
                cashierId: payment.cashierId,
                amount: cashierLedgerEntry.debitAmount.toString(),
                reason: input.reason
              } as never,
              ipAddress: input.ipAddress
            }
          });
        }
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

      await reconcileVendorAccountSummaryTx(tx, input.tenantId, payment.vendorId);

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
    }, { maxWait: 10000, timeout: 20000 });
  }
}

