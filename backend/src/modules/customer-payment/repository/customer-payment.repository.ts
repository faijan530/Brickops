import { Prisma, CustomerLedgerEntryType, CustomerPaymentMethod } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { assertOutstandingConsistent } from "../../customer-summary/service/reconciliation";

export class CustomerPaymentRepository {
  private linkedSaleIdFromNotes(value?: string | null) {
    if (!value) return null;
    const match = value.match(/sale\s+([0-9a-f-]{36})/i);
    return match?.[1] ?? null;
  }
  findCustomer(tenantId: string, customerId: string) {
    return prisma.customer.findFirst({ where: { tenantId, id: customerId, deletedAt: null, status: "ACTIVE" } });
  }

  async list(
    tenantId: string,
    page = 1,
    pageSize = 50,
    filters?: { customerId?: string; paymentMethod?: CustomerPaymentMethod; dateFrom?: Date; dateTo?: Date; search?: string }
  ) {
    const search = filters?.search?.trim();
    const where: Prisma.CustomerPaymentWhereInput = {
      tenantId,
      ...(filters?.customerId ? { customerId: filters.customerId } : {}),
      ...(filters?.paymentMethod ? { paymentMethod: filters.paymentMethod } : {}),
      ...(filters?.dateFrom || filters?.dateTo
        ? {
            paymentDate: {
              ...(filters?.dateFrom ? { gte: filters.dateFrom } : {}),
              ...(filters?.dateTo ? { lte: filters.dateTo } : {})
            }
          }
        : {}),
      ...(search
        ? {
            OR: [
              { notes: { contains: search, mode: "insensitive" } },
              { customer: { name: { contains: search, mode: "insensitive" } } },
              { customer: { mobile: { contains: search, mode: "insensitive" } } },
              { receivedByUser: { fullName: { contains: search, mode: "insensitive" } } }
            ]
          }
        : {})
    };

    const [rows, total] = await Promise.all([
      prisma.customerPayment.findMany({
        where,
        include: { customer: true, receivedByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } } },
        orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.customerPayment.count({ where })
    ]);

    return {
      rows: rows.map((row) => ({ ...row, linkedSaleId: this.linkedSaleIdFromNotes(row.notes) })),
      total,
      page,
      pageSize
    };
  }

  createPaymentWithLedgerAndSummary(input: {
    tenantId: string;
    customerId: string;
    amount: Prisma.Decimal;
    paymentMethod: CustomerPaymentMethod;
    paymentDate: Date;
    receivedByUserId: string;
    notes?: string;
    idempotencyKey?: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      if (input.idempotencyKey) {
        const existing = await tx.customerPayment.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
        if (existing) return { payment: existing, reused: true };
      }

      const existingSummary = await tx.customerAccountSummary.findFirst({ where: { tenantId: input.tenantId, customerId: input.customerId } });

      const payment = await tx.customerPayment.create({
        data: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          amount: input.amount,
          paymentMethod: input.paymentMethod,
          paymentDate: input.paymentDate,
          receivedByUserId: input.receivedByUserId,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey
        }
      });

      let nextBalance: Prisma.Decimal;
      if (existingSummary) {
        await tx.customerAccountSummary.update({
          where: { id: existingSummary.id },
          data: {
            totalReceived: { increment: input.amount },
            currentOutstanding: { decrement: input.amount },
            lastPaymentDate: input.paymentDate
          }
        });
        const updatedSummary = await tx.customerAccountSummary.findUniqueOrThrow({ where: { id: existingSummary.id } });
        assertOutstandingConsistent(updatedSummary);
        nextBalance = updatedSummary.currentOutstanding;
      } else {
        const createdSummary = await tx.customerAccountSummary.create({
          data: {
            tenantId: input.tenantId,
            customerId: input.customerId,
            totalSales: new Prisma.Decimal(0),
            totalReceived: input.amount,
            currentOutstanding: new Prisma.Decimal(0).sub(input.amount),
            lastPaymentDate: input.paymentDate
          }
        });
        assertOutstandingConsistent(createdSummary);
        nextBalance = createdSummary.currentOutstanding;
      }

      await tx.customerLedger.create({
        data: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          createdBy: input.receivedByUserId,
          referenceId: payment.id,
          referenceType: "PAYMENT",
          entryType: CustomerLedgerEntryType.PAYMENT,
          debit: new Prisma.Decimal(0),
          credit: input.amount,
          balanceAfter: nextBalance,
          notes: input.notes
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.receivedByUserId,
          action: "CUSTOMER_PAYMENT_CREATED",
          entityType: "customer_payment",
          entityId: payment.id,
          newValue: payment as never,
          ipAddress: input.ipAddress
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.receivedByUserId,
          action: "CUSTOMER_LEDGER_UPDATED",
          entityType: "customer",
          entityId: input.customerId,
          newValue: { referenceId: payment.id, referenceType: "CUSTOMER_PAYMENT" } as never,
          ipAddress: input.ipAddress
        }
      });
      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.receivedByUserId,
          action: "CUSTOMER_SUMMARY_UPDATED",
          entityType: "customer",
          entityId: input.customerId,
          newValue: { currentOutstanding: nextBalance.toString(), referenceType: "PAYMENT", referenceId: payment.id } as never,
          ipAddress: input.ipAddress
        }
      });

      return { payment, reused: false };
    });
  }
}
