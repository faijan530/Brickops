import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export class VendorLedgerRepository {
  async listByVendor(
    tenantId: string,
    vendorId: string,
    filters: {
      entryType?: "PURCHASE" | "PAYMENT" | "ADJUSTMENT" | "OPENING_BALANCE" | "ADVANCE_APPLIED" | "ADVANCE_REVERSAL";
      referenceType?: "PURCHASE" | "ADJUSTMENT" | "PRODUCTION" | "PAYMENT" | "OPENING_BALANCE" | "ADVANCE_SETTLEMENT";
      referenceId?: string;
      dateFrom?: Date;
      dateTo?: Date;
    },
    page = 1,
    pageSize = 50
  ) {
    const where: Prisma.VendorLedgerWhereInput = {
      tenantId,
      vendorId,
      ...(filters.entryType ? { entryType: filters.entryType } : {}),
      ...(filters.referenceType ? { referenceType: filters.referenceType } : {}),
      ...(filters.referenceId ? { referenceId: filters.referenceId } : {}),
      ...(filters.dateFrom || filters.dateTo
        ? {
            createdAt: {
              ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
              ...(filters.dateTo ? { lte: filters.dateTo } : {})
            }
          }
        : {})
    };

    const [rows, total] = await Promise.all([
      prisma.vendorLedger.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.vendorLedger.count({ where })
    ]);

    const createdByIds = Array.from(new Set(rows.map((row) => row.createdBy).filter(Boolean)));
    const createdByUsers = createdByIds.length
      ? await prisma.user.findMany({
          where: { tenantId, id: { in: createdByIds } },
          select: {
            id: true,
            fullName: true,
            role: { select: { name: true } }
          }
        })
      : [];

    const paymentReferenceIds = rows
      .filter((row) => row.referenceType === "PAYMENT" && row.referenceId)
      .map((row) => row.referenceId as string);
    const purchaseReferenceIds = rows
      .filter((row) => row.referenceType === "PURCHASE" && row.referenceId)
      .map((row) => row.referenceId as string);

    const paymentMeta = paymentReferenceIds.length
      ? await prisma.vendorPayment.findMany({
          where: { tenantId, id: { in: paymentReferenceIds } },
          select: {
            id: true,
            paymentMethod: true,
            paymentDate: true,
            notes: true,
            paidByUser: {
              select: {
                id: true,
                fullName: true,
                role: { select: { name: true } }
              }
            }
          }
        })
      : [];
    const purchaseMeta = purchaseReferenceIds.length
      ? await prisma.materialPurchase.findMany({
          where: { tenantId, id: { in: purchaseReferenceIds } },
          select: {
            id: true,
            invoiceNumber: true,
            purchaseDate: true,
            quantity: true,
            rate: true,
            paidAmount: true,
            dueAmount: true,
            advanceApplied: true,
            paymentStatus: true,
            notes: true,
            paymentMethod: true,
            material: {
              select: {
                name: true,
                unit: {
                  select: {
                    code: true,
                    name: true
                  }
                }
              }
            }
          }
        })
      : [];

    const paymentMap = new Map(paymentMeta.map((row) => [row.id, row]));
    const purchaseMap = new Map(purchaseMeta.map((row) => [row.id, row]));
    const createdByMap = new Map(
      createdByUsers.map((user) => [
        user.id,
        {
          id: user.id,
          fullName: user.fullName,
          role: user.role?.name
        }
      ])
    );
    const enrichedRows = rows.map((row) => {
      if (row.referenceType === "PAYMENT" && row.referenceId) {
        const payment = paymentMap.get(row.referenceId);
        if (!payment) return row;
        return {
          ...row,
          createdByUser: createdByMap.get(row.createdBy) ?? null,
          paymentMethod: payment.paymentMethod,
          paymentDate: payment.paymentDate,
          notes: payment.notes ?? row.notes,
          paidByUser: payment.paidByUser
            ? {
                id: payment.paidByUser.id,
                fullName: payment.paidByUser.fullName,
                role: payment.paidByUser.role?.name
              }
            : null
        };
      }
      if (row.referenceType === "PURCHASE" && row.referenceId) {
        const purchase = purchaseMap.get(row.referenceId);
        if (!purchase) return row;
        return {
          ...row,
          createdByUser: createdByMap.get(row.createdBy) ?? null,
          notes: purchase.notes ?? row.notes,
          purchaseMeta: {
            invoiceNumber: purchase.invoiceNumber,
            purchaseDate: purchase.purchaseDate,
            materialName: purchase.material.name,
            quantity: purchase.quantity,
            rate: purchase.rate,
            paidAmount: purchase.paidAmount,
            dueAmount: purchase.dueAmount,
            advanceApplied: purchase.advanceApplied,
            paymentStatus: purchase.paymentStatus,
            unitLabel: purchase.material.unit.code || purchase.material.unit.name,
            paymentMethod: purchase.paymentMethod,
            notes: purchase.notes
          }
        };
      }
      return {
        ...row,
        createdByUser: createdByMap.get(row.createdBy) ?? null
      };
    });

    return { rows: enrichedRows, total, page, pageSize };
  }

  createAdjustmentWithSummary(input: {
    tenantId: string;
    vendorId: string;
    createdBy: string;
    amount: Prisma.Decimal;
    direction: "DEBIT" | "CREDIT";
    adjustmentDate: Date;
    notes?: string;
    idempotencyKey?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      if (input.idempotencyKey) {
        const existingPayment = await tx.vendorPayment.findFirst({
          where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey }
        });
        if (existingPayment) {
          const existingLedger = await tx.vendorLedger.findFirst({
            where: { tenantId: input.tenantId, referenceId: existingPayment.id, referenceType: "ADJUSTMENT" }
          });
          if (existingLedger) return { ledger: existingLedger, reused: true };
        }
      }

      const existingSummary = await tx.vendorAccountSummary.findFirst({
        where: { tenantId: input.tenantId, vendorId: input.vendorId }
      });

      const payment = await tx.vendorPayment.create({
        data: {
          tenantId: input.tenantId,
          vendorId: input.vendorId,
          amount: input.amount,
          paymentMethod: "CASH",
          paymentDate: input.adjustmentDate,
          paidByUserId: input.createdBy,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey
        }
      });

      let nextBalance: Prisma.Decimal;
      if (existingSummary) {
        await tx.vendorAccountSummary.update({
          where: { id: existingSummary.id },
          data:
            input.direction === "DEBIT"
              ? {
                  currentOutstanding: { increment: input.amount }
                }
              : {
                  totalPaid: { increment: input.amount },
                  currentOutstanding: { decrement: input.amount },
                  lastPaymentDate: input.adjustmentDate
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
            totalPaid: input.direction === "CREDIT" ? input.amount : new Prisma.Decimal(0),
            currentOutstanding: input.direction === "DEBIT" ? input.amount : new Prisma.Decimal(0).sub(input.amount),
            lastPaymentDate: input.direction === "CREDIT" ? input.adjustmentDate : null
          }
        });
        nextBalance = createdSummary.currentOutstanding;
      }

      const ledger = await tx.vendorLedger.create({
        data: {
          tenantId: input.tenantId,
          vendorId: input.vendorId,
          createdBy: input.createdBy,
          referenceId: payment.id,
          referenceType: "ADJUSTMENT",
          entryType: "ADJUSTMENT",
          debit: input.direction === "DEBIT" ? input.amount : new Prisma.Decimal(0),
          credit: input.direction === "CREDIT" ? input.amount : new Prisma.Decimal(0),
          balanceAfter: nextBalance,
          notes: input.notes
        }
      });

      return { ledger, reused: false };
    }, { maxWait: 10000, timeout: 20000 });
  }

  getLastBalance(tenantId: string, vendorId: string) {
    return prisma.vendorLedger.findFirst({
      where: { tenantId, vendorId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { balanceAfter: true }
    });
  }
}
