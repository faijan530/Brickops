import { Prisma, CustomerLedgerEntryType, CustomerPaymentMethod, SalesPaymentStatus, SalesStatus } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { assertOutstandingConsistent } from "../../customer-summary/service/reconciliation";
import { AppError } from "../../../core/exceptions/app-error";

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

      // Verify the customer exists and is active
      const customer = await tx.customer.findFirst({
        where: { tenantId: input.tenantId, id: input.customerId, deletedAt: null, status: "ACTIVE" }
      });
      if (!customer) {
        throw new AppError("Customer not found or inactive", 404, "CUSTOMER_NOT_FOUND");
      }

      // 1. Fetch completed outstanding sales in FIFO order
      const outstandingSales = await tx.sale.findMany({
        where: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          salesStatus: SalesStatus.COMPLETED,
          dueAmount: { gt: 0 }
        },
        orderBy: [
          { salesDate: "asc" },
          { createdAt: "asc" },
          { id: "asc" }
        ]
      });

      // 2. Fetch ledger details to verify outstanding balance before this payment
      const ledgerAggBefore = await tx.customerLedger.aggregate({
        where: { tenantId: input.tenantId, customerId: input.customerId },
        _sum: { debit: true, credit: true }
      });
      const totalSalesBefore = ledgerAggBefore._sum.debit ?? new Prisma.Decimal(0);
      const totalReceivedBefore = ledgerAggBefore._sum.credit ?? new Prisma.Decimal(0);
      const currentOutstandingBefore = totalSalesBefore.sub(totalReceivedBefore);

      // Prevent overpayment
      if (input.amount.greaterThan(currentOutstandingBefore)) {
        throw new AppError("Payment amount exceeds outstanding balance", 400, "CUSTOMER_PAYMENT_OVERPAYMENT");
      }

      // 3. Distribute payment amount to outstanding sales
      let remaining = new Prisma.Decimal(input.amount);
      for (const sale of outstandingSales) {
        if (remaining.equals(0)) break;
        const allocated = Prisma.Decimal.min(sale.dueAmount, remaining);
        const newPaidAmount = sale.paidAmount.add(allocated);
        const newDueAmount = sale.dueAmount.sub(allocated);
        const newPaymentStatus = newDueAmount.equals(0) ? SalesPaymentStatus.PAID : SalesPaymentStatus.PARTIAL;

        await tx.sale.update({
          where: { id: sale.id },
          data: {
            paidAmount: newPaidAmount,
            dueAmount: newDueAmount,
            paymentStatus: newPaymentStatus
          }
        });

        await tx.invoiceSnapshot.updateMany({
          where: { tenantId: input.tenantId, saleId: sale.id },
          data: {
            paidAmount: newPaidAmount,
            dueAmount: newDueAmount
          }
        });

        remaining = remaining.sub(allocated);
      }

      // 4. Create customer payment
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

      // 5. Create customer ledger entry
      const nextBalance = currentOutstandingBefore.sub(input.amount);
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

      // 6. Recalculate customer summary totals without extra DB queries
      const totalSales = totalSalesBefore;
      const totalReceived = totalReceivedBefore.add(input.amount);
      const currentOutstanding = nextBalance;

      const existingSummary = await tx.customerAccountSummary.findFirst({ where: { tenantId: input.tenantId, customerId: input.customerId } });
      
      const lastSaleDate = existingSummary?.lastSaleDate ?? null;
      let lastPaymentDate = input.paymentDate;
      if (existingSummary?.lastPaymentDate && existingSummary.lastPaymentDate > input.paymentDate) {
        lastPaymentDate = existingSummary.lastPaymentDate;
      }

      if (existingSummary) {
        await tx.customerAccountSummary.update({
          where: { id: existingSummary.id },
          data: {
            totalSales,
            totalReceived,
            currentOutstanding,
            lastPaymentDate,
            lastSaleDate
          }
        });
      } else {
        await tx.customerAccountSummary.create({
          data: {
            tenantId: input.tenantId,
            customerId: input.customerId,
            totalSales,
            totalReceived,
            currentOutstanding,
            lastPaymentDate,
            lastSaleDate
          }
        });
      }

      const updatedSummary = await tx.customerAccountSummary.findFirstOrThrow({ where: { tenantId: input.tenantId, customerId: input.customerId } });
      assertOutstandingConsistent(updatedSummary);

      // 7. Delete Dashboard Cache
      await tx.dashboardCache.deleteMany({
        where: { tenantId: input.tenantId }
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
    }, {
      timeout: 15000
    });
  }
}
