import { Prisma, CashierLedgerTransactionType, CashierLedgerStatus } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";

export const CASHIER_FUNDING_SOURCE_TYPES = [
  "OWNER_CONTRIBUTION",
  "LOAN_RECEIVED",
  "ACCOUNT_TRANSFER",
  "OTHER_RECEIPT"
] as const;

export type CashierFundingSourceType = (typeof CASHIER_FUNDING_SOURCE_TYPES)[number];

const CASHIER_FUNDING_REFERENCE_PREFIX = "CASHIER_FUNDING:";
const fundingReferenceType = (sourceType: CashierFundingSourceType) =>
  `${CASHIER_FUNDING_REFERENCE_PREFIX}${sourceType}`;
const fundingReferenceTypes = CASHIER_FUNDING_SOURCE_TYPES.map(fundingReferenceType);

export class CashierRepository {
  async findUser(tenantId: string, userId: string) {
    return prisma.user.findFirst({
      where: { tenantId, id: userId, deletedAt: null, status: "ACTIVE" }
    });
  }

  async findPlant(tenantId: string, plantId: string) {
    return prisma.plant.findFirst({
      where: { tenantId, id: plantId, deletedAt: null, status: "ACTIVE" }
    });
  }

  async findCashier(tenantId: string, plantId: string, userId: string) {
    return prisma.cashier.findFirst({
      where: { tenantId, plantId, userId }
    });
  }

  async findById(tenantId: string, id: string) {
    return prisma.cashier.findFirst({
      where: { tenantId, id },
      include: {
        user: { select: { id: true, fullName: true, email: true, mobile: true } },
        plant: { select: { id: true, name: true } }
      }
    });
  }

  async create(input: {
    tenantId: string;
    plantId: string;
    userId: string;
    openingBalance: Prisma.Decimal;
    isActive: boolean;
    createdBy: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.cashier.findFirst({
        where: { tenantId: input.tenantId, plantId: input.plantId, userId: input.userId }
      });
      if (existing) {
        throw new AppError(
          "A cashier record already exists for this user at the selected plant",
          409,
          "CASHIER_DUPLICATE"
        );
      }

      const cashier = await tx.cashier.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          userId: input.userId,
          openingBalance: input.openingBalance,
          isActive: input.isActive,
          createdBy: input.createdBy
        },
        include: {
          user: { select: { fullName: true } },
          plant: { select: { name: true } }
        }
      });

      if (input.openingBalance.greaterThan(0)) {
        await tx.cashierLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: input.plantId,
            cashierId: cashier.id,
            transactionType: CashierLedgerTransactionType.OPENING_BALANCE,
            referenceType: "OPENING_BALANCE",
            referenceId: cashier.id,
            creditAmount: input.openingBalance,
            debitAmount: new Prisma.Decimal(0),
            transactionDate: new Date(),
            status: CashierLedgerStatus.ACTIVE,
            remarks: "Opening Balance",
            createdBy: input.createdBy,
            idempotencyKey: `${input.tenantId}:CASHIER:${cashier.id}:OPENING_BALANCE`
          }
        });
      }

      return cashier;
    });
  }

  async update(tenantId: string, id: string, isActive: boolean) {
    return prisma.cashier.updateMany({
      where: { tenantId, id },
      data: { isActive }
    });
  }

  async list(tenantId: string, plantId?: string) {
    const cashiers = await prisma.cashier.findMany({
      where: {
        tenantId,
        ...(plantId ? { plantId } : {})
      },
      include: {
        user: { select: { id: true, fullName: true, email: true, mobile: true } },
        plant: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: "desc" }
    });

    const [aggregates, fundingAggregates, collectionAggregates] = await Promise.all([
      prisma.cashierLedger.groupBy({
        by: ["cashierId"],
        where: {
          tenantId,
          status: CashierLedgerStatus.ACTIVE
        },
        _sum: {
          creditAmount: true,
          debitAmount: true
        }
      }),
      prisma.cashierLedger.groupBy({
        by: ["cashierId"],
        where: {
          tenantId,
          status: CashierLedgerStatus.ACTIVE,
          referenceType: { in: fundingReferenceTypes }
        },
        _sum: { creditAmount: true }
      }),
      prisma.cashierLedger.groupBy({
        by: ["cashierId"],
        where: {
          tenantId,
          status: CashierLedgerStatus.ACTIVE,
          transactionType: CashierLedgerTransactionType.CUSTOMER_PAYMENT
        },
        _sum: { creditAmount: true }
      })
    ]);

    return cashiers.map((cashier) => {
      const agg = aggregates.find((a) => a.cashierId === cashier.id);
      const fundingAgg = fundingAggregates.find((a) => a.cashierId === cashier.id);
      const collectionAgg = collectionAggregates.find((a) => a.cashierId === cashier.id);
      const creditSum = agg?._sum.creditAmount ?? new Prisma.Decimal(0);
      const totalDebit = agg?._sum.debitAmount ?? new Prisma.Decimal(0);
      const totalFundsAdded = fundingAgg?._sum.creditAmount ?? new Prisma.Decimal(0);
      const totalCredit = collectionAgg?._sum.creditAmount ?? new Prisma.Decimal(0);
      const currentBalance = creditSum.sub(totalDebit);

      return {
        ...cashier,
        totalCredit,
        totalFundsAdded,
        totalDebit,
        currentBalance
      };
    });
  }

  async getSummary(tenantId: string, cashierId: string) {
    const cashier = await prisma.cashier.findFirst({
      where: { tenantId, id: cashierId }
    });
    if (!cashier) return null;

    const [aggregate, fundingAggregate, collectionAggregate] = await Promise.all([
      prisma.cashierLedger.aggregate({
        where: {
          tenantId,
          cashierId,
          status: CashierLedgerStatus.ACTIVE
        },
        _sum: {
          creditAmount: true,
          debitAmount: true
        }
      }),
      prisma.cashierLedger.aggregate({
        where: {
          tenantId,
          cashierId,
          status: CashierLedgerStatus.ACTIVE,
          referenceType: { in: fundingReferenceTypes }
        },
        _sum: { creditAmount: true }
      }),
      prisma.cashierLedger.aggregate({
        where: {
          tenantId,
          cashierId,
          status: CashierLedgerStatus.ACTIVE,
          transactionType: CashierLedgerTransactionType.CUSTOMER_PAYMENT
        },
        _sum: { creditAmount: true }
      })
    ]);

    const creditSum = aggregate._sum.creditAmount ?? new Prisma.Decimal(0);
    const totalDebit = aggregate._sum.debitAmount ?? new Prisma.Decimal(0);
    const totalFundsAdded = fundingAggregate._sum.creditAmount ?? new Prisma.Decimal(0);
    const totalCredit = collectionAggregate._sum.creditAmount ?? new Prisma.Decimal(0);
    const currentBalance = creditSum.sub(totalDebit);

    return {
      openingBalance: cashier.openingBalance,
      totalCredit,
      totalFundsAdded,
      totalDebit,
      currentBalance
    };
  }

  async getLedger(
    tenantId: string,
    cashierId: string,
    page = 1,
    pageSize = 50,
    filters?: {
      transactionType?: CashierLedgerTransactionType;
      dateFrom?: Date;
      dateTo?: Date;
      search?: string;
    }
  ) {
    const search = filters?.search?.trim();
    const where: Prisma.CashierLedgerWhereInput = {
      tenantId,
      cashierId,
      ...(filters?.transactionType ? { transactionType: filters.transactionType } : {}),
      ...(filters?.dateFrom || filters?.dateTo
        ? {
            transactionDate: {
              ...(filters?.dateFrom ? { gte: filters.dateFrom } : {}),
              ...(filters?.dateTo ? { lte: filters.dateTo } : {})
            }
          }
        : {}),
      ...(search ? { remarks: { contains: search, mode: "insensitive" } } : {})
    };

    const [rows, total] = await Promise.all([
      prisma.cashierLedger.findMany({
        where,
        include: {
          createdByUser: { select: { id: true, fullName: true } },
          reversals: { select: { id: true } }
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.cashierLedger.count({ where })
    ]);

    if (rows.length === 0) {
      return { rows: [], total, page, pageSize };
    }

    // Chronologically compute running balances
    const oldestEntry = rows[rows.length - 1];

    const startAgg = await prisma.cashierLedger.aggregate({
      where: {
        tenantId,
        cashierId,
        OR: [
          { createdAt: { lt: oldestEntry.createdAt } },
          {
            createdAt: oldestEntry.createdAt,
            id: { lt: oldestEntry.id }
          }
        ]
      },
      _sum: {
        creditAmount: true,
        debitAmount: true
      }
    });

    let running = (startAgg._sum.creditAmount ?? new Prisma.Decimal(0))
      .sub(startAgg._sum.debitAmount ?? new Prisma.Decimal(0));

    const rowsWithBalance = [...rows];
    for (let i = rowsWithBalance.length - 1; i >= 0; i--) {
      const entry = rowsWithBalance[i];
      if (entry.status === CashierLedgerStatus.ACTIVE || entry.status === CashierLedgerStatus.REVERSED) {
        running = running.add(entry.creditAmount).sub(entry.debitAmount);
      }
      (entry as any).runningBalance = running;
    }

    const mappedRows = rowsWithBalance.map((row) => {
      const isReversed = row.reversalOfLedgerId !== null || (row.reversals && row.reversals.length > 0);
      const fundingSourceType = row.referenceType.startsWith(CASHIER_FUNDING_REFERENCE_PREFIX)
        ? row.referenceType.slice(CASHIER_FUNDING_REFERENCE_PREFIX.length)
        : undefined;
      return {
        ...row,
        status: isReversed ? "REVERSED" : "ACTIVE",
        fundingSourceType
      };
    });

    return {
      rows: mappedRows,
      total,
      page,
      pageSize
    };
  }

  async createFunding(input: {
    tenantId: string;
    cashierId: string;
    sourceType: CashierFundingSourceType;
    sourceName: string;
    amount: Prisma.Decimal;
    transactionDate: Date;
    referenceNumber?: string;
    remarks?: string;
    idempotencyKey: string;
    createdBy: string;
  }) {
    const referenceType = fundingReferenceType(input.sourceType);
    const normalizedIdempotencyKey = `${input.tenantId}:CASHIER_FUNDING:${input.idempotencyKey}`;
    const remarksParts = [
      `Source: ${input.sourceName}`,
      input.referenceNumber ? `Reference: ${input.referenceNumber}` : undefined,
      input.remarks ? `Note: ${input.remarks}` : undefined
    ].filter(Boolean);
    const ledgerRemarks = remarksParts.join(" | ");

    try {
      return await prisma.$transaction(async (tx) => {
        const cashier = await tx.cashier.findFirst({
          where: { id: input.cashierId, tenantId: input.tenantId }
        });
        if (!cashier) throw new AppError("Cashier not found", 404, "CASHIER_NOT_FOUND");
        if (!cashier.isActive) throw new AppError("Cashier is inactive", 400, "CASHIER_INACTIVE");

        const existing = await tx.cashierLedger.findFirst({
          where: { tenantId: input.tenantId, idempotencyKey: normalizedIdempotencyKey }
        });

        if (existing) {
          const sameRequest =
            existing.cashierId === input.cashierId &&
            existing.referenceType === referenceType &&
            existing.creditAmount.equals(input.amount) &&
            existing.debitAmount.equals(0) &&
            existing.transactionDate.getTime() === input.transactionDate.getTime() &&
            (existing.remarks ?? "") === ledgerRemarks;

          if (!sameRequest) {
            throw new AppError(
              "This idempotency key was already used for a different funding request",
              409,
              "CASHIER_FUNDING_IDEMPOTENCY_CONFLICT"
            );
          }

          return { ledger: existing, duplicate: true };
        }

        const ledger = await tx.cashierLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: cashier.plantId,
            cashierId: input.cashierId,
            transactionType: CashierLedgerTransactionType.MANUAL_CREDIT,
            referenceType,
            referenceId: null,
            creditAmount: input.amount,
            debitAmount: new Prisma.Decimal(0),
            transactionDate: input.transactionDate,
            status: CashierLedgerStatus.ACTIVE,
            remarks: ledgerRemarks,
            createdBy: input.createdBy,
            idempotencyKey: normalizedIdempotencyKey
          }
        });

        return { ledger, duplicate: false };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const existing = await prisma.cashierLedger.findFirst({
          where: { tenantId: input.tenantId, idempotencyKey: normalizedIdempotencyKey }
        });

        if (existing) {
          const sameRequest =
            existing.cashierId === input.cashierId &&
            existing.referenceType === referenceType &&
            existing.creditAmount.equals(input.amount) &&
            existing.debitAmount.equals(0) &&
            existing.transactionDate.getTime() === input.transactionDate.getTime() &&
            (existing.remarks ?? "") === ledgerRemarks;

          if (!sameRequest) {
            throw new AppError(
              "This idempotency key was already used for a different funding request",
              409,
              "CASHIER_FUNDING_IDEMPOTENCY_CONFLICT"
            );
          }

          return { ledger: existing, duplicate: true };
        }
      }
      throw error;
    }
  }

  async createHandover(input: {
    tenantId: string;
    cashierId: string;
    amount: Prisma.Decimal;
    receivedByUserId: string;
    handoverDate: Date;
    remarks?: string;
    createdBy: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const cashier = await tx.cashier.findFirst({
        where: { id: input.cashierId, tenantId: input.tenantId },
        include: { user: true }
      });
      if (!cashier) throw new AppError("Cashier not found", 404, "CASHIER_NOT_FOUND");
      if (!cashier.isActive) throw new AppError("Cashier is inactive", 400, "CASHIER_INACTIVE");

      const handover = await tx.cashHandover.create({
        data: {
          tenantId: input.tenantId,
          cashierId: input.cashierId,
          amount: input.amount,
          receivedByUserId: input.receivedByUserId,
          handoverDate: input.handoverDate,
          remarks: input.remarks,
          createdBy: input.createdBy
        }
      });

      const ledger = await tx.cashierLedger.create({
        data: {
          tenantId: input.tenantId,
          plantId: cashier.plantId,
          cashierId: input.cashierId,
          transactionType: CashierLedgerTransactionType.MANUAL_DEBIT,
          referenceType: "CASH_HANDOVER",
          referenceId: handover.id,
          creditAmount: new Prisma.Decimal(0),
          debitAmount: input.amount,
          transactionDate: input.handoverDate,
          status: CashierLedgerStatus.ACTIVE,
          remarks: input.remarks ?? "Cash Handover",
          createdBy: input.createdBy,
          idempotencyKey: `${input.tenantId}:CASH_HANDOVER:${handover.id}`
        }
      });

      // Check if the receiving user has an active cashier account for the same plant
      const recipientCashier = await tx.cashier.findFirst({
        where: {
          tenantId: input.tenantId,
          userId: input.receivedByUserId,
          plantId: cashier.plantId,
          isActive: true
        }
      });

      if (recipientCashier) {
        await tx.cashierLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: cashier.plantId,
            cashierId: recipientCashier.id,
            transactionType: CashierLedgerTransactionType.MANUAL_CREDIT,
            referenceType: "CASH_HANDOVER",
            referenceId: handover.id,
            creditAmount: input.amount,
            debitAmount: new Prisma.Decimal(0),
            transactionDate: input.handoverDate,
            status: CashierLedgerStatus.ACTIVE,
            remarks: input.remarks ?? `Received cash handover from ${cashier.user?.fullName || "Cashier"}`,
            createdBy: input.createdBy,
            idempotencyKey: `${input.tenantId}:CASH_HANDOVER_RECEIVE:${handover.id}`
          }
        });
      }

      return { handover, ledger };
    });
  }
}