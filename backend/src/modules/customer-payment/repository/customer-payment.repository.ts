import {
  CustomerLedgerEntryType,
  CustomerPaymentMethod,
  CustomerPaymentStatus,
  Prisma,
  SalesPaymentStatus,
  SalesStatus,
  CashierLedgerTransactionType,
  CashierLedgerStatus,
  PaymentPurpose
} from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import {
  assertOperationalPlantAccess,
  resolveOperationalPlantScope
} from "../../../shared/security/plant-scope";
import { assertOutstandingConsistent } from "../../customer-summary/service/reconciliation";

type PaymentWithLedgerType = {
  id: string;
  tenantId: string;
  customerId: string;
  amount: Prisma.Decimal;
  paymentDate: Date;
  createdAt: Date;
  paymentMethod: CustomerPaymentMethod;
  status: CustomerPaymentStatus;
  idempotencyKey: string | null;
  notes: string | null;
  ledgerReferenceType: "PAYMENT" | "ADJUSTMENT" | null;
};

export class CustomerPaymentRepository {
  private activePaymentWhere(): Prisma.CustomerPaymentWhereInput {
    return { status: CustomerPaymentStatus.ACTIVE };
  }

  private linkedSaleIdFromNotes(value?: string | null) {
    if (!value) return null;
    const match = value.match(/sale\s+([0-9a-f-]{36})/i);
    return match?.[1] ?? null;
  }

  private paymentSequenceOrderBy(): Prisma.CustomerPaymentOrderByWithRelationInput[] {
    return [{ paymentDate: "asc" }, { createdAt: "asc" }, { id: "asc" }];
  }

  private saleSequenceOrderBy(): Prisma.SaleOrderByWithRelationInput[] {
    return [{ salesDate: "asc" }, { createdAt: "asc" }, { id: "asc" }];
  }

  private async buildReplayState(tx: Prisma.TransactionClient, tenantId: string, customerId: string, excludePaymentId?: string) {
    const sales = await tx.sale.findMany({
      where: { tenantId, customerId, salesStatus: SalesStatus.COMPLETED },
      orderBy: this.saleSequenceOrderBy(),
      select: {
        id: true,
        plantId: true,
        totalAmount: true,
        salesDate: true,
        createdAt: true
      }
    });

    const payments = await tx.customerPayment.findMany({
      where: {
        tenantId,
        customerId,
        ...(excludePaymentId ? { NOT: { id: excludePaymentId } } : {}),
        ...this.activePaymentWhere()
      },
      orderBy: this.paymentSequenceOrderBy(),
      select: {
        id: true,
        tenantId: true,
        customerId: true,
        amount: true,
        paymentDate: true,
        createdAt: true,
        paymentMethod: true,
        status: true,
        idempotencyKey: true,
        notes: true
      }
    });

    const paymentIds = payments.map((payment) => payment.id);
    const ledgerRows = paymentIds.length
      ? await tx.customerLedger.findMany({
          where: { tenantId, customerId, referenceId: { in: paymentIds } },
          select: { referenceId: true, referenceType: true, entryType: true }
        })
      : [];

    const saleIdSet = new Set(sales.map((sale) => sale.id));
    const paymentRows: PaymentWithLedgerType[] = payments.map((payment) => {
      const ledger = ledgerRows.find((row) => row.referenceId === payment.id);
      return {
        ...payment,
        ledgerReferenceType:
          ledger?.referenceType === "PAYMENT" && ledger.entryType === CustomerLedgerEntryType.PAYMENT
            ? "PAYMENT"
            : ledger?.referenceType === "ADJUSTMENT"
            ? "ADJUSTMENT"
            : null
      };
    });

    const directSalePayments = new Map<string, Prisma.Decimal>();
    const standalonePayments: PaymentWithLedgerType[] = [];
    const paymentAllocations = new Map<string, Array<{ saleId: string; amount: Prisma.Decimal }>>();
    const remainingDueBySale = new Map<string, Prisma.Decimal>();

    for (const sale of sales) remainingDueBySale.set(sale.id, new Prisma.Decimal(sale.totalAmount));

    for (const payment of paymentRows) {
      if (payment.ledgerReferenceType !== "PAYMENT") continue;

      const linkedSaleId = this.linkedSaleIdFromNotes(payment.notes) ?? this.linkedSaleIdFromNotes(payment.idempotencyKey);
      if (linkedSaleId && saleIdSet.has(linkedSaleId)) {
        const existing = directSalePayments.get(linkedSaleId) ?? new Prisma.Decimal(0);
        const next = existing.add(payment.amount);
        directSalePayments.set(linkedSaleId, next);
        remainingDueBySale.set(linkedSaleId, Prisma.Decimal.max(new Prisma.Decimal(0), (remainingDueBySale.get(linkedSaleId) ?? new Prisma.Decimal(0)).sub(payment.amount)));
        paymentAllocations.set(payment.id, [{ saleId: linkedSaleId, amount: payment.amount }]);
      } else {
        standalonePayments.push(payment);
      }
    }

    for (const payment of standalonePayments) {
      let remaining = new Prisma.Decimal(payment.amount);
      const allocations: Array<{ saleId: string; amount: Prisma.Decimal }> = [];

      for (const sale of sales) {
        if (remaining.lte(0)) break;
        const dueLeft = remainingDueBySale.get(sale.id) ?? new Prisma.Decimal(0);
        if (dueLeft.lte(0)) continue;

        const allocated = Prisma.Decimal.min(dueLeft, remaining);
        allocations.push({ saleId: sale.id, amount: allocated });
        remainingDueBySale.set(sale.id, dueLeft.sub(allocated));
        remaining = remaining.sub(allocated);
      }

      paymentAllocations.set(payment.id, allocations);
    }

    const paidBySale = new Map<string, Prisma.Decimal>();
    for (const sale of sales) {
      const allocated = [...paymentAllocations.values()].reduce((sum, allocations) => {
        const row = allocations.find((entry) => entry.saleId === sale.id);
        return row ? sum.add(row.amount) : sum;
      }, new Prisma.Decimal(0));
      paidBySale.set(sale.id, allocated);
    }

    return {
      sales,
      paymentRows,
      paymentAllocations,
      paidBySale
    };
  }

  private async backfillAllocationRows(
    tx: Prisma.TransactionClient,
    tenantId: string,
    customerId: string,
    excludePaymentId?: string
  ) {
    const replay = await this.buildReplayState(tx, tenantId, customerId, excludePaymentId);

    for (const payment of replay.paymentRows) {
      const allocations = replay.paymentAllocations.get(payment.id) ?? [];
      if (!allocations.length) continue;

      await tx.customerPaymentAllocation.createMany({
        data: allocations.map((allocation) => ({
          tenantId,
          paymentId: payment.id,
          saleId: allocation.saleId,
          amount: allocation.amount
        })),
        skipDuplicates: true
      });
    }

    return replay;
  }

  private paymentStatusFor(total: Prisma.Decimal, paid: Prisma.Decimal): SalesPaymentStatus {
    if (paid.gte(total)) return SalesPaymentStatus.PAID;
    if (paid.gt(0)) return SalesPaymentStatus.PARTIAL;
    return SalesPaymentStatus.DUE;
  }

  findCustomer(tenantId: string, customerId: string) {
    return prisma.customer.findFirst({ where: { tenantId, id: customerId, deletedAt: null, status: "ACTIVE" } });
  }

  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({
      where: { tenantId, userId },
      select: { plantId: true }
    });
  }

  async findById(tenantId: string, id: string) {
    const payment = await prisma.customerPayment.findFirst({
      where: { tenantId, id },
      include: {
        customer: true,
        receivedByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } },
        reversedByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } },
        allocations: { select: { saleId: true, amount: true } }
      }
    });

    if (!payment) return null;
    return {
      ...payment,
      linkedSaleId: this.linkedSaleIdFromNotes(payment.notes) ?? this.linkedSaleIdFromNotes(payment.idempotencyKey)
    };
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
        include: {
          customer: true,
          receivedByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } },
          reversedByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } },
          allocations: { select: { saleId: true, amount: true } }
        },
        orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.customerPayment.count({ where })
    ]);

    return {
      rows: rows.map((row) => ({
        ...row,
        linkedSaleId: this.linkedSaleIdFromNotes(row.notes) ?? this.linkedSaleIdFromNotes(row.idempotencyKey)
      })),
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
    cashierId?: string;
    purpose?: PaymentPurpose;
  }) {
    return prisma.$transaction(async (tx) => {
      return this.createPaymentWithLedgerAndSummaryTx(tx, input);
    }, {
      maxWait: 10000,
      timeout: 20000
    });
  }

  async createPaymentWithLedgerAndSummaryTx(
    tx: Prisma.TransactionClient,
    input: {
      tenantId: string;
      customerId: string;
      amount: Prisma.Decimal;
      paymentMethod: CustomerPaymentMethod;
      paymentDate: Date;
      receivedByUserId: string;
      notes?: string;
      idempotencyKey?: string;
      ipAddress?: string;
      cashierId?: string;
      purpose?: PaymentPurpose;
      /** When set, this sale is prioritised first in the allocation order (e.g. immediate payment on a new sale). */
      preferredSaleId?: string;
    }
  ) {
    if (input.idempotencyKey) {
      const existing = await tx.customerPayment.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existing) return { payment: existing, reused: true };
    }

    const customer = await tx.customer.findFirst({
      where: { tenantId: input.tenantId, id: input.customerId, deletedAt: null, status: "ACTIVE" }
    });
    if (!customer) {
      throw new AppError("Customer not found or inactive", 404, "CUSTOMER_NOT_FOUND");
    }

    const plantScope = await resolveOperationalPlantScope(
      input.tenantId,
      input.receivedByUserId,
      tx
    );

    let cashier: any = null;
    if (input.cashierId) {
      cashier = await tx.cashier.findFirst({
        where: { id: input.cashierId, tenantId: input.tenantId }
      });
      if (!cashier) throw new AppError("Cashier not found", 404, "CASHIER_NOT_FOUND");
      if (!cashier.isActive) throw new AppError("Cashier is inactive", 400, "CASHIER_INACTIVE");

      assertOperationalPlantAccess(
        plantScope,
        cashier.plantId,
        "You do not have access to this plant"
      );
    } else if (!plantScope.allPlants && plantScope.plantIds.length === 0) {
      throw new AppError(
        "You do not have an active Plant responsibility for this payment",
        403,
        "PLANT_ACCESS_FORBIDDEN"
      );
    }

    const outstandingSalesRaw = await tx.sale.findMany({
      where: {
        tenantId: input.tenantId,
        customerId: input.customerId,
        salesStatus: SalesStatus.COMPLETED,
        dueAmount: { gt: 0 },
        ...(cashier ? { plantId: cashier.plantId } : {})
      },
      orderBy: this.saleSequenceOrderBy()
    });
    // If a preferred sale is specified (e.g. immediate payment on new sale creation),
    // move it to the front so it gets allocated first.
    const outstandingSales = input.preferredSaleId
      ? [
          ...outstandingSalesRaw.filter((s) => s.id === input.preferredSaleId),
          ...outstandingSalesRaw.filter((s) => s.id !== input.preferredSaleId)
        ]
      : outstandingSalesRaw;

    const ledgerAggBefore = await tx.customerLedger.aggregate({
      where: { tenantId: input.tenantId, customerId: input.customerId },
      _sum: { debit: true, credit: true }
    });
    const totalSalesBefore = ledgerAggBefore._sum.debit ?? new Prisma.Decimal(0);

    const purpose = input.purpose ?? PaymentPurpose.AUTO;
    let remaining = new Prisma.Decimal(input.amount);
    const allocations: Array<{ saleId: string; amount: Prisma.Decimal }> = [];

    if (purpose === PaymentPurpose.AUTO) {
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

        allocations.push({ saleId: sale.id, amount: allocated });
        remaining = remaining.sub(allocated);
      }

      if (remaining.gt(0)) {
        const totalAllocatedToSales = input.amount.sub(remaining);
        const summaryBefore = await tx.customerAccountSummary.findFirst({ where: { tenantId: input.tenantId, customerId: input.customerId } });
        const unlinkedOutstanding = summaryBefore ? Prisma.Decimal.max(new Prisma.Decimal(0), summaryBefore.currentOutstanding.sub(totalAllocatedToSales)) : new Prisma.Decimal(0);
        const unlinkedApplied = Prisma.Decimal.min(unlinkedOutstanding, remaining);
        remaining = remaining.sub(unlinkedApplied);
      }
    }

    const appliedToOutstanding = input.amount.sub(remaining);
    const advanceCreated = remaining;

    let payment;
    try {
      payment = await tx.customerPayment.create({
        data: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          amount: input.amount,
          paymentMethod: input.paymentMethod,
          paymentDate: input.paymentDate,
          receivedByUserId: input.receivedByUserId,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey,
          cashierId: input.cashierId,
          purpose,
          appliedToOutstanding,
          advanceCreated
        }
      });
    } catch (error) {
      if (input.idempotencyKey && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const existing = await tx.customerPayment.findFirst({
          where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey }
        });
        if (existing) return { payment: existing, reused: true };
      }
      throw error;
    }

    if (cashier) {
      await tx.cashierLedger.create({
        data: {
          tenantId: input.tenantId,
          plantId: cashier.plantId,
          cashierId: cashier.id,
          transactionType: CashierLedgerTransactionType.CUSTOMER_PAYMENT,
          referenceType: "CUSTOMER_PAYMENT",
          referenceId: payment.id,
          creditAmount: input.amount,
          debitAmount: new Prisma.Decimal(0),
          transactionDate: input.paymentDate,
          status: CashierLedgerStatus.ACTIVE,
          remarks: input.notes ?? `Payment from customer: ${customer.name}`,
          createdBy: input.receivedByUserId,
          idempotencyKey: `${input.tenantId}:CUSTOMER_PAYMENT:${payment.id}:POST`
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.receivedByUserId,
          action: "CASHIER_PAYMENT_CREDIT_POSTED",
          entityType: "cashier_ledger",
          entityId: cashier.id,
          newValue: {
            cashierId: cashier.id,
            amount: input.amount.toString(),
            referenceType: "CUSTOMER_PAYMENT",
            referenceId: payment.id
          } as never,
          ipAddress: input.ipAddress
        }
      });
    }

    if (allocations.length) {
      await tx.customerPaymentAllocation.createMany({
        data: allocations.map((allocation) => ({
          tenantId: input.tenantId,
          paymentId: payment.id,
          saleId: allocation.saleId,
          amount: allocation.amount
        }))
      });
    }

    const nextBalance = (await tx.customerAccountSummary.findFirst({ where: { tenantId: input.tenantId, customerId: input.customerId } }))?.currentOutstanding.sub(appliedToOutstanding) ?? totalSalesBefore.sub(appliedToOutstanding);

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

    const existingSummary = await tx.customerAccountSummary.findFirst({ where: { tenantId: input.tenantId, customerId: input.customerId } });
    if (existingSummary) {
      await tx.customerAccountSummary.update({
        where: { id: existingSummary.id },
        data: {
          totalReceived: { increment: input.amount },
          currentOutstanding: { decrement: appliedToOutstanding },
          availableAdvance: { increment: advanceCreated },
          lastPaymentDate:
            existingSummary.lastPaymentDate && existingSummary.lastPaymentDate > input.paymentDate
              ? existingSummary.lastPaymentDate
              : input.paymentDate
        }
      });
    } else {
      await tx.customerAccountSummary.create({
        data: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          totalSales: totalSalesBefore,
          totalReceived: input.amount,
          currentOutstanding: totalSalesBefore.sub(appliedToOutstanding),
          availableAdvance: advanceCreated,
          lastPaymentDate: input.paymentDate
        }
      });
    }

    const updatedSummary = await tx.customerAccountSummary.findFirstOrThrow({ where: { tenantId: input.tenantId, customerId: input.customerId } });
    assertOutstandingConsistent(updatedSummary);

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
  }

  reverseWithFinancials(input: {
    tenantId: string;
    customerId: string;
    paymentId: string;
    userId: string;
    reason: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const payment = await tx.customerPayment.findFirst({
        where: { id: input.paymentId, tenantId: input.tenantId },
        include: {
          customer: true,
          cashier: { select: { plantId: true } },
          allocations: { select: { saleId: true, amount: true } }
        }
      });

      if (!payment) {
        throw new AppError("Customer payment not found", 404, "CUSTOMER_PAYMENT_NOT_FOUND");
      }
      if (payment.customerId !== input.customerId) {
        throw new AppError("Customer payment not found", 404, "CUSTOMER_PAYMENT_NOT_FOUND");
      }
      if (payment.status === CustomerPaymentStatus.REVERSED) {
        throw new AppError("Customer payment is already reversed", 409, "CUSTOMER_PAYMENT_ALREADY_REVERSED");
      }

      const ledgerEntry = await tx.customerLedger.findFirst({
        where: { tenantId: input.tenantId, customerId: input.customerId, referenceId: payment.id },
        select: { referenceType: true, entryType: true }
      });
      if (!ledgerEntry || ledgerEntry.referenceType !== "PAYMENT" || ledgerEntry.entryType !== CustomerLedgerEntryType.PAYMENT) {
        throw new AppError("Only active customer payment transactions can be reversed", 400, "CUSTOMER_PAYMENT_REVERSAL_UNSUPPORTED");
      }

      const replay = await this.backfillAllocationRows(tx, input.tenantId, input.customerId);
      const targetReplay = replay.paymentRows.find((row) => row.id === payment.id);
      const targetAllocations = replay.paymentAllocations.get(payment.id) ?? payment.allocations;

      const plantScope = await resolveOperationalPlantScope(
        input.tenantId,
        input.userId,
        tx
      );
      const saleIds = new Set(targetAllocations.map((row) => row.saleId));
      let hasPlantProvenance = Boolean(payment.cashier?.plantId);

      if (payment.cashier?.plantId) {
        assertOperationalPlantAccess(
          plantScope,
          payment.cashier.plantId,
          "You are not authorized to reverse payments for this plant"
        );
      }

      if (saleIds.size > 0) {
        const plants = await tx.sale.findMany({
          where: { tenantId: input.tenantId, id: { in: [...saleIds] } },
          select: { plantId: true }
        });
        hasPlantProvenance = plants.length > 0;
        for (const plant of plants) {
          assertOperationalPlantAccess(
            plantScope,
            plant.plantId,
            "You are not authorized to reverse payments for this plant"
          );
        }
      }

      if (!hasPlantProvenance && !plantScope.allPlants && plantScope.plantIds.length === 0) {
        throw new AppError(
          "You do not have an active Plant responsibility for this payment reversal",
          403,
          "PLANT_ACCESS_FORBIDDEN"
        );
      }

      if (payment.cashierId) {
        const cashierLedgerEntry = await tx.cashierLedger.findFirst({
          where: {
            tenantId: input.tenantId,
            cashierId: payment.cashierId,
            referenceType: "CUSTOMER_PAYMENT",
            referenceId: payment.id,
            status: CashierLedgerStatus.ACTIVE
          }
        });
        if (!cashierLedgerEntry) {
          throw new AppError("Active cashier ledger entry not found", 404, "CASHIER_LEDGER_NOT_FOUND");
        }

        const existingReversal = await tx.cashierLedger.findFirst({
          where: {
            tenantId: input.tenantId,
            cashierId: payment.cashierId,
            transactionType: CashierLedgerTransactionType.CUSTOMER_PAYMENT_REVERSAL,
            referenceType: "CUSTOMER_PAYMENT",
            referenceId: payment.id
          }
        });
        if (existingReversal) {
          throw new AppError("Cashier transaction already reversed", 409, "CASHIER_TRANSACTION_ALREADY_REVERSED");
        }

        await tx.cashierLedger.update({
          where: { id: cashierLedgerEntry.id },
          data: { status: CashierLedgerStatus.REVERSED }
        });

        await tx.cashierLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: cashierLedgerEntry.plantId,
            cashierId: payment.cashierId,
            transactionType: CashierLedgerTransactionType.CUSTOMER_PAYMENT_REVERSAL,
            referenceType: "CUSTOMER_PAYMENT",
            referenceId: payment.id,
            creditAmount: new Prisma.Decimal(0),
            debitAmount: cashierLedgerEntry.creditAmount,
            transactionDate: new Date(),
            status: CashierLedgerStatus.REVERSED,
            remarks: `Payment reversal: ${input.reason}`,
            createdBy: input.userId,
            reversalOfLedgerId: cashierLedgerEntry.id,
            idempotencyKey: `${input.tenantId}:CUSTOMER_PAYMENT:${payment.id}:REVERSE`
          }
        });

        await tx.auditLog.create({
          data: {
            tenantId: input.tenantId,
            userId: input.userId,
            action: "CASHIER_PAYMENT_REVERSAL_POSTED",
            entityType: "cashier_ledger",
            entityId: payment.cashierId,
            newValue: {
              cashierId: payment.cashierId,
              amount: cashierLedgerEntry.creditAmount.toString(),
              referenceType: "CUSTOMER_PAYMENT",
              referenceId: payment.id
            } as never,
            ipAddress: input.ipAddress
          }
        });
      }

      const marked = await tx.customerPayment.updateMany({
        where: { id: payment.id, tenantId: input.tenantId, status: CustomerPaymentStatus.ACTIVE },
        data: {
          status: CustomerPaymentStatus.REVERSED,
          reversedAt: new Date(),
          reversedByUserId: input.userId,
          reversalReason: input.reason
        }
      });
      if (marked.count !== 1) {
        throw new AppError("Customer payment is already reversed", 409, "CUSTOMER_PAYMENT_ALREADY_REVERSED");
      }

      const replayAfterReversal = await this.buildReplayState(tx, input.tenantId, input.customerId, payment.id);
      for (const sale of replayAfterReversal.sales) {
        const paidAmount = replayAfterReversal.paidBySale.get(sale.id) ?? new Prisma.Decimal(0);
        if (paidAmount.lt(0) || paidAmount.gt(sale.totalAmount)) {
          throw new AppError("Cannot reverse payment: invalid invoice balance detected", 400, "CUSTOMER_PAYMENT_REVERSAL_INVALID_BALANCE");
        }

        const dueAmount = sale.totalAmount.sub(paidAmount);
        if (dueAmount.lt(0)) {
          throw new AppError("Cannot reverse payment: invalid invoice balance detected", 400, "CUSTOMER_PAYMENT_REVERSAL_INVALID_BALANCE");
        }

        await tx.sale.update({
          where: { id: sale.id },
          data: {
            paidAmount,
            dueAmount,
            paymentStatus: this.paymentStatusFor(sale.totalAmount, paidAmount)
          }
        });

        await tx.invoiceSnapshot.updateMany({
          where: { tenantId: input.tenantId, saleId: sale.id },
          data: {
            paidAmount,
            dueAmount
          }
        });
      }

      const existingSummary = await tx.customerAccountSummary.findFirst({
        where: { tenantId: input.tenantId, customerId: input.customerId }
      });
      if (!existingSummary) {
        throw new AppError("Customer account summary not found", 404, "CUSTOMER_SUMMARY_NOT_FOUND");
      }
      if (existingSummary.totalReceived.sub(payment.amount).lt(0)) {
        throw new AppError("Cannot reverse payment: would result in negative total received balance", 400, "CUSTOMER_PAYMENT_REVERSAL_INVALID_BALANCE");
      }
      if (payment.advanceCreated.gt(0) && existingSummary.availableAdvance.lt(payment.advanceCreated)) {
        throw new AppError("Some of this advance has already been used. Reverse the related advance settlements first.", 400, "CUSTOMER_PAYMENT_ADVANCE_CONSUMED");
      }

      const latestRemainingPayment = await tx.customerPayment.findFirst({
        where: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          ...this.activePaymentWhere(),
          NOT: { id: payment.id }
        },
        orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }, { id: "desc" }]
      });

      const updatedSummary = await tx.customerAccountSummary.update({
        where: { id: existingSummary.id },
        data: {
          totalReceived: { decrement: payment.amount },
          currentOutstanding: { increment: payment.appliedToOutstanding },
          availableAdvance: { decrement: payment.advanceCreated },
          lastPaymentDate: latestRemainingPayment?.paymentDate ?? null
        }
      });
      assertOutstandingConsistent(updatedSummary);

      await tx.customerLedger.create({
        data: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          createdBy: input.userId,
          referenceId: payment.id,
          referenceType: "PAYMENT",
          entryType: CustomerLedgerEntryType.ADJUSTMENT,
          debit: payment.amount,
          credit: new Prisma.Decimal(0),
          balanceAfter: updatedSummary.currentOutstanding,
          notes: `Payment reversal: ${input.reason}`
        }
      });

      await tx.dashboardCache.deleteMany({
        where: { tenantId: input.tenantId }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "CUSTOMER_PAYMENT_REVERSED",
          entityType: "customer_payment",
          entityId: payment.id,
          oldValue: {
            paymentId: payment.id,
            amount: payment.amount.toString(),
            status: payment.status,
            allocations: targetAllocations.map((row) => ({ saleId: row.saleId, amount: row.amount.toString() }))
          } as never,
          newValue: {
            status: CustomerPaymentStatus.REVERSED,
            reversedBy: input.userId,
            reversedAt: new Date(),
            reason: input.reason,
            customerId: input.customerId,
            affectedInvoiceIds: targetAllocations.map((row) => row.saleId)
          } as never,
          ipAddress: input.ipAddress
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "CUSTOMER_LEDGER_UPDATED",
          entityType: "customer",
          entityId: input.customerId,
          newValue: { referenceId: payment.id, referenceType: "CUSTOMER_PAYMENT_REVERSAL" } as never,
          ipAddress: input.ipAddress
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "CUSTOMER_SUMMARY_UPDATED",
          entityType: "customer",
          entityId: input.customerId,
          newValue: { currentOutstanding: updatedSummary.currentOutstanding.toString(), referenceType: "PAYMENT_REVERSAL", referenceId: payment.id } as never,
          ipAddress: input.ipAddress
        }
      });

      const updatedPayment = await tx.customerPayment.findUniqueOrThrow({
        where: { id: payment.id },
        include: {
          customer: true,
          receivedByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } },
          reversedByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } },
          allocations: { select: { saleId: true, amount: true } }
        }
      });

      return {
        payment: {
          ...updatedPayment,
          linkedSaleId: targetReplay ? this.linkedSaleIdFromNotes(targetReplay.notes) ?? this.linkedSaleIdFromNotes(targetReplay.idempotencyKey) : null
        },
        summary: updatedSummary,
        affectedSaleIds: [...saleIds]
      };
    }, {
      maxWait: 10000,
      timeout: 20000
    });
  }
}
