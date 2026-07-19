import { ExpenseLedgerType, ExpensePaymentMethod, ExpenseStatus, Prisma, CashierLedgerTransactionType, CashierLedgerStatus } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";

const money = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(2);

function startOfUtcDay(input: Date) {
  return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
}

type ExpenseWriteSnapshot = {
  categoryId: string;
  amount: Prisma.Decimal;
  expenseDate: Date;
  paymentMethod?: ExpensePaymentMethod | null;
  paymentTimestamp?: Date | null;
  paymentNotes?: string | null;
  notes?: string | null;
  paidByUserId?: string | null;
};

export class ExpenseRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  findPlant(tenantId: string, plantId: string) {
    return prisma.plant.findFirst({ where: { tenantId, id: plantId, status: "ACTIVE", deletedAt: null } });
  }

  findCategory(tenantId: string, categoryId: string) {
    return prisma.expenseCategory.findFirst({ where: { tenantId, id: categoryId, status: "ACTIVE", deletedAt: null } });
  }

  findUser(tenantId: string, userId: string) {
    return prisma.user.findFirst({ where: { tenantId, id: userId, status: "ACTIVE", deletedAt: null }, select: { id: true } });
  }

  async list(input: {
    tenantId: string;
    plantIds?: string[];
    plantId?: string;
    categoryId?: string;
    paymentMethod?: ExpensePaymentMethod;
    status?: ExpenseStatus;
    expenseDateFrom?: string;
    expenseDateTo?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const where: Prisma.ExpenseWhereInput = {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : {}),
      ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {}),
      ...(input.categoryId ? { categoryId: input.categoryId } : {}),
      ...(input.paymentMethod ? { paymentMethod: input.paymentMethod } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.expenseDateFrom || input.expenseDateTo
        ? {
            expenseDate: {
              ...(input.expenseDateFrom ? { gte: new Date(input.expenseDateFrom) } : {}),
              ...(input.expenseDateTo ? { lte: new Date(input.expenseDateTo) } : {})
            }
          }
        : {}),
      ...(input.search
        ? {
            OR: [
              { notes: { contains: input.search, mode: "insensitive" } },
              { paymentNotes: { contains: input.search, mode: "insensitive" } },
              { category: { name: { contains: input.search, mode: "insensitive" } } },
              { plant: { name: { contains: input.search, mode: "insensitive" } } }
            ]
          }
        : {})
    };

    const [rows, total] = await prisma.$transaction([
      prisma.expense.findMany({
        where,
        include: {
          plant: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
          createdByUser: { select: { id: true, fullName: true } },
          paidByUser: { select: { id: true, fullName: true } }
        },
        orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.expense.count({ where })
    ]);

    return { rows, total, page, pageSize };
  }

  findById(tenantId: string, id: string) {
    return prisma.expense.findFirst({
      where: { tenantId, id },
      include: {
        plant: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        createdByUser: { select: { id: true, fullName: true } },
        paidByUser: { select: { id: true, fullName: true } },
        ledgers: {
          include: {
            createdByUser: { select: { id: true, fullName: true } },
            plant: { select: { id: true, name: true } },
            category: { select: { id: true, name: true } }
          },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }]
        }
      }
    });
  }

  recent(input: { tenantId: string; plantIds?: string[]; plantId?: string; take?: number }) {
    return prisma.expense.findMany({
      where: {
        tenantId: input.tenantId,
        ...(input.plantId ? { plantId: input.plantId } : {}),
        ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {})
      },
      include: {
        plant: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        createdByUser: { select: { id: true, fullName: true } },
        paidByUser: { select: { id: true, fullName: true } }
      },
      orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      take: input.take ?? 25
    });
  }

  private async adjustDailySummary(
    tx: Prisma.TransactionClient,
    input: { tenantId: string; plantId: string; categoryId: string; expenseDate: Date; amountDelta: Prisma.Decimal; countDelta: number }
  ) {
    const summaryDate = startOfUtcDay(input.expenseDate);
    const existing = await tx.expenseDailySummary.findUnique({
      where: {
        tenantId_plantId_categoryId_summaryDate: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          categoryId: input.categoryId,
          summaryDate
        }
      }
    });

    if (existing) {
      const nextCount = existing.expenseCount + input.countDelta;
      const nextAmount = existing.totalAmount.add(input.amountDelta);
      if (nextCount <= 0 && nextAmount.lessThanOrEqualTo(0)) {
        await tx.expenseDailySummary.delete({ where: { id: existing.id } });
        return;
      }

      await tx.expenseDailySummary.update({
        where: { id: existing.id },
        data: {
          expenseCount: nextCount,
          totalAmount: nextAmount
        }
      });
      return;
    }

    if (input.countDelta <= 0) return;
    await tx.expenseDailySummary.create({
      data: {
        tenantId: input.tenantId,
        plantId: input.plantId,
        categoryId: input.categoryId,
        summaryDate,
        totalAmount: input.amountDelta,
        expenseCount: input.countDelta
      }
    });
  }

  private async appendLedger(
    tx: Prisma.TransactionClient,
    input: {
      tenantId: string;
      expenseId: string;
      plantId: string;
      createdBy: string;
      ledgerType: ExpenseLedgerType;
      mutationIdempotencyKey?: string;
      snapshot: ExpenseWriteSnapshot & { amount: Prisma.Decimal; expenseStatus: ExpenseStatus };
    }
  ) {
    await tx.expenseLedger.create({
      data: {
        tenantId: input.tenantId,
        expenseId: input.expenseId,
        plantId: input.plantId,
        categoryId: input.snapshot.categoryId,
        ledgerType: input.ledgerType,
        amount: input.snapshot.amount,
        expenseDate: input.snapshot.expenseDate,
        paymentMethod: input.snapshot.paymentMethod ?? null,
        paymentTimestamp: input.snapshot.paymentTimestamp ?? null,
        paymentNotes: input.snapshot.paymentNotes ?? null,
        notes: input.snapshot.notes ?? null,
        expenseStatus: input.snapshot.expenseStatus,
        mutationIdempotencyKey: input.mutationIdempotencyKey,
        createdBy: input.createdBy
      }
    });
  }

  async create(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    categoryId: string;
    amount: number;
    expenseDate: Date;
    paymentMethod?: ExpensePaymentMethod;
    paymentTimestamp?: Date;
    paymentNotes?: string;
    notes?: string;
    paidByUserId?: string;
    idempotencyKey: string;
    ipAddress?: string;
    cashierId?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.expense.findFirst({
        where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey }
      });
      if (existing) {
        const expense = await tx.expense.findFirstOrThrow({
          where: { id: existing.id },
          include: {
            plant: { select: { id: true, name: true } },
            category: { select: { id: true, name: true } },
            createdByUser: { select: { id: true, fullName: true } },
            paidByUser: { select: { id: true, fullName: true } }
          }
        });
        return { expense, reused: true };
      }

      let cashier: any = null;
      if (input.cashierId) {
        cashier = await tx.cashier.findFirst({
          where: { id: input.cashierId, tenantId: input.tenantId }
        });
        if (!cashier) throw new AppError("Cashier not found", 404, "CASHIER_NOT_FOUND");
        if (!cashier.isActive) throw new AppError("Cashier is inactive", 400, "CASHIER_INACTIVE");

        if (cashier.plantId !== input.plantId) {
          throw new AppError("Cashier does not belong to the selected plant", 400, "CASHIER_PLANT_MISMATCH");
        }

        const userPlants = await tx.userPlant.findMany({
          where: { tenantId: input.tenantId, userId: input.userId, isActive: true }
        });
        if (userPlants.length > 0 && !userPlants.some((up) => up.plantId === cashier.plantId)) {
          throw new AppError("You do not have access to this plant", 403, "PLANT_ACCESS_FORBIDDEN");
        }
      }

      const amount = money(input.amount);
      const expense = await tx.expense.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          categoryId: input.categoryId,
          amount,
          expenseDate: input.expenseDate,
          paymentMethod: input.paymentMethod ?? null,
          paymentTimestamp: input.paymentTimestamp ?? null,
          paymentNotes: input.paymentNotes,
          notes: input.notes,
          createdBy: input.userId,
          paidByUserId: input.paidByUserId,
          idempotencyKey: input.idempotencyKey,
          cashierId: input.cashierId
        }
      });

      if (cashier && input.paymentMethod !== "UPI" && input.paymentMethod !== "BANK_TRANSFER" && input.paymentMethod !== "CHEQUE") {
        await tx.cashierLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: cashier.plantId,
            cashierId: cashier.id,
            transactionType: CashierLedgerTransactionType.EXPENSE,
            referenceType: "EXPENSE",
            referenceId: expense.id,
            creditAmount: new Prisma.Decimal(0),
            debitAmount: amount,
            transactionDate: input.expenseDate,
            status: CashierLedgerStatus.ACTIVE,
            remarks: input.notes ?? `Expense: ${expense.id}`,
            createdBy: input.userId,
            idempotencyKey: `${input.tenantId}:EXPENSE:${expense.id}:POST`
          }
        });

        await tx.auditLog.create({
          data: {
            tenantId: input.tenantId,
            userId: input.userId,
            action: "CASHIER_EXPENSE_DEBIT_POSTED",
            entityType: "cashier_ledger",
            entityId: cashier.id,
            newValue: {
              cashierId: cashier.id,
              amount: amount.toString(),
              referenceType: "EXPENSE",
              referenceId: expense.id
            } as never,
            ipAddress: input.ipAddress
          }
        });
      }

      await this.appendLedger(tx, {
        tenantId: input.tenantId,
        expenseId: expense.id,
        plantId: expense.plantId,
        createdBy: input.userId,
        ledgerType: ExpenseLedgerType.EXPENSE_CREATED,
        mutationIdempotencyKey: input.idempotencyKey,
        snapshot: {
          categoryId: expense.categoryId,
          amount: expense.amount,
          expenseDate: expense.expenseDate,
          paymentMethod: expense.paymentMethod,
          paymentTimestamp: expense.paymentTimestamp,
          paymentNotes: expense.paymentNotes,
          notes: expense.notes,
          paidByUserId: expense.paidByUserId,
          expenseStatus: expense.status
        }
      });

      await this.adjustDailySummary(tx, {
        tenantId: input.tenantId,
        plantId: expense.plantId,
        categoryId: expense.categoryId,
        expenseDate: expense.expenseDate,
        amountDelta: expense.amount,
        countDelta: 1
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "EXPENSE_CREATED",
          entityType: "expense",
          entityId: expense.id,
          newValue: {
            plantId: expense.plantId,
            categoryId: expense.categoryId,
            amount: expense.amount.toString(),
            expenseDate: expense.expenseDate.toISOString(),
            idempotencyKey: input.idempotencyKey
          } as never,
          ipAddress: input.ipAddress
        }
      });

      const fullExpense = await tx.expense.findFirstOrThrow({
        where: { id: expense.id },
        include: {
          plant: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
          createdByUser: { select: { id: true, fullName: true } },
          paidByUser: { select: { id: true, fullName: true } }
        }
      });
      return { expense: fullExpense, reused: false };
    });
  }

  async update(input: {
    tenantId: string;
    userId: string;
    expenseId: string;
    updates: {
      categoryId?: string;
      amount?: number;
      expenseDate?: Date;
      paymentMethod?: ExpensePaymentMethod | null;
      paymentTimestamp?: Date | null;
      paymentNotes?: string | null;
      notes?: string | null;
      paidByUserId?: string | null;
      status?: ExpenseStatus;
    };
    idempotencyKey: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.expense.findFirst({ where: { tenantId: input.tenantId, id: input.expenseId } });
      if (!existing) return null;

      const replay = await tx.expenseLedger.findFirst({
        where: {
          tenantId: input.tenantId,
          expenseId: input.expenseId,
          mutationIdempotencyKey: input.idempotencyKey
        }
      });
      if (replay) {
        const expense = await tx.expense.findFirstOrThrow({
          where: { tenantId: input.tenantId, id: input.expenseId },
          include: {
            plant: { select: { id: true, name: true } },
            category: { select: { id: true, name: true } },
            createdByUser: { select: { id: true, fullName: true } },
            paidByUser: { select: { id: true, fullName: true } }
          }
        });
        return { expense, reused: true };
      }

      if (input.updates.status === ExpenseStatus.CANCELLED) {
        if (existing.status === ExpenseStatus.CANCELLED) {
          const expense = await tx.expense.findFirstOrThrow({
            where: { tenantId: input.tenantId, id: input.expenseId },
            include: {
              plant: { select: { id: true, name: true } },
              category: { select: { id: true, name: true } },
              createdByUser: { select: { id: true, fullName: true } },
              paidByUser: { select: { id: true, fullName: true } }
            }
          });
          return { expense, reused: true };
        }

        if (existing.cashierId && existing.paymentMethod !== "UPI" && existing.paymentMethod !== "BANK_TRANSFER" && existing.paymentMethod !== "CHEQUE") {
          const cashierLedgerEntry = await tx.cashierLedger.findFirst({
            where: {
              tenantId: input.tenantId,
              cashierId: existing.cashierId,
              referenceType: "EXPENSE",
              referenceId: existing.id,
              status: CashierLedgerStatus.ACTIVE
            }
          });
          if (!cashierLedgerEntry) {
            throw new AppError("Active cashier ledger entry not found", 404, "CASHIER_LEDGER_NOT_FOUND");
          }

          const existingReversal = await tx.cashierLedger.findFirst({
            where: {
              tenantId: input.tenantId,
              cashierId: existing.cashierId,
              transactionType: CashierLedgerTransactionType.EXPENSE_REVERSAL,
              referenceType: "EXPENSE",
              referenceId: existing.id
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
              cashierId: existing.cashierId,
              transactionType: CashierLedgerTransactionType.EXPENSE_REVERSAL,
              referenceType: "EXPENSE",
              referenceId: existing.id,
              creditAmount: cashierLedgerEntry.debitAmount,
              debitAmount: new Prisma.Decimal(0),
              transactionDate: new Date(),
              status: CashierLedgerStatus.REVERSED,
              remarks: `Expense cancellation: ${existing.id}`,
              createdBy: input.userId,
              reversalOfLedgerId: cashierLedgerEntry.id,
              idempotencyKey: `${input.tenantId}:EXPENSE:${existing.id}:REVERSE`
            }
          });

          await tx.auditLog.create({
            data: {
              tenantId: input.tenantId,
              userId: input.userId,
              action: "CASHIER_EXPENSE_REVERSAL_POSTED",
              entityType: "cashier_ledger",
              entityId: existing.cashierId,
              newValue: {
                cashierId: existing.cashierId,
                amount: cashierLedgerEntry.debitAmount.toString(),
                referenceType: "EXPENSE",
                referenceId: existing.id
              } as never,
              ipAddress: input.ipAddress
            }
          });
        }

        const updated = await tx.expense.updateMany({
          where: { tenantId: input.tenantId, id: input.expenseId, status: ExpenseStatus.ACTIVE },
          data: { status: ExpenseStatus.CANCELLED, cancelledAt: new Date() }
        });
        if (updated.count !== 1) throw new Error("Stale expense cancellation request");

        const cancelled = await tx.expense.findFirstOrThrow({ where: { tenantId: input.tenantId, id: input.expenseId } });
        await this.appendLedger(tx, {
          tenantId: input.tenantId,
          expenseId: cancelled.id,
          plantId: cancelled.plantId,
          createdBy: input.userId,
          ledgerType: ExpenseLedgerType.EXPENSE_CANCELLED,
          mutationIdempotencyKey: input.idempotencyKey,
          snapshot: {
            categoryId: cancelled.categoryId,
            amount: cancelled.amount,
            expenseDate: cancelled.expenseDate,
            paymentMethod: cancelled.paymentMethod,
            paymentTimestamp: cancelled.paymentTimestamp,
            paymentNotes: cancelled.paymentNotes,
            notes: cancelled.notes,
            paidByUserId: cancelled.paidByUserId,
            expenseStatus: cancelled.status
          }
        });
        await this.adjustDailySummary(tx, {
          tenantId: input.tenantId,
          plantId: existing.plantId,
          categoryId: existing.categoryId,
          expenseDate: existing.expenseDate,
          amountDelta: existing.amount.neg(),
          countDelta: -1
        });
        await tx.auditLog.create({
          data: {
            tenantId: input.tenantId,
            userId: input.userId,
            action: "EXPENSE_CANCELLED",
            entityType: "expense",
            entityId: existing.id,
            oldValue: { status: existing.status } as never,
            newValue: { status: ExpenseStatus.CANCELLED, idempotencyKey: input.idempotencyKey } as never,
            ipAddress: input.ipAddress
          }
        });
      } else {
        if (existing.status === ExpenseStatus.CANCELLED) {
          throw new Error("Cancelled expenses cannot be updated");
        }

        if (existing.cashierId) {
          const isChangingAmount = input.updates.amount !== undefined && !money(input.updates.amount).equals(existing.amount);
          const isChangingDate = input.updates.expenseDate !== undefined && new Date(input.updates.expenseDate).getTime() !== new Date(existing.expenseDate).getTime();
          if (isChangingAmount || isChangingDate) {
            throw new Error("Expense update restricted: Financial fields (amount/date) cannot be updated for cashier-linked expenses. Please cancel and recreate the expense.");
          }
        }

        const nextAmount = input.updates.amount === undefined ? existing.amount : money(input.updates.amount);
        const nextExpenseDate = input.updates.expenseDate ?? existing.expenseDate;
        const nextCategoryId = input.updates.categoryId ?? existing.categoryId;
        const nextPaymentMethod = input.updates.paymentMethod === undefined ? existing.paymentMethod : input.updates.paymentMethod;
        const nextPaymentTimestamp = input.updates.paymentTimestamp === undefined ? existing.paymentTimestamp : input.updates.paymentTimestamp;
        const nextPaymentNotes = input.updates.paymentNotes === undefined ? existing.paymentNotes : input.updates.paymentNotes;
        const nextNotes = input.updates.notes === undefined ? existing.notes : input.updates.notes;
        const nextPaidByUserId = input.updates.paidByUserId === undefined ? existing.paidByUserId : input.updates.paidByUserId;

        await tx.expense.update({
          where: { id: existing.id },
          data: {
            amount: nextAmount,
            expenseDate: nextExpenseDate,
            categoryId: nextCategoryId,
            paymentMethod: nextPaymentMethod,
            paymentTimestamp: nextPaymentTimestamp,
            paymentNotes: nextPaymentNotes,
            notes: nextNotes,
            paidByUserId: nextPaidByUserId
          }
        });

        const sameBucket =
          existing.plantId === existing.plantId &&
          existing.categoryId === nextCategoryId &&
          startOfUtcDay(existing.expenseDate).getTime() === startOfUtcDay(nextExpenseDate).getTime();

        if (sameBucket) {
          const amountDelta = nextAmount.sub(existing.amount);
          if (!amountDelta.isZero()) {
            await this.adjustDailySummary(tx, {
              tenantId: input.tenantId,
              plantId: existing.plantId,
              categoryId: existing.categoryId,
              expenseDate: existing.expenseDate,
              amountDelta,
              countDelta: 0
            });
          }
        } else {
          await this.adjustDailySummary(tx, {
            tenantId: input.tenantId,
            plantId: existing.plantId,
            categoryId: existing.categoryId,
            expenseDate: existing.expenseDate,
            amountDelta: existing.amount.neg(),
            countDelta: -1
          });
          await this.adjustDailySummary(tx, {
            tenantId: input.tenantId,
            plantId: existing.plantId,
            categoryId: nextCategoryId,
            expenseDate: nextExpenseDate,
            amountDelta: nextAmount,
            countDelta: 1
          });
        }

        await this.appendLedger(tx, {
          tenantId: input.tenantId,
          expenseId: existing.id,
          plantId: existing.plantId,
          createdBy: input.userId,
          ledgerType: ExpenseLedgerType.EXPENSE_UPDATED,
          mutationIdempotencyKey: input.idempotencyKey,
          snapshot: {
            categoryId: nextCategoryId,
            amount: nextAmount,
            expenseDate: nextExpenseDate,
            paymentMethod: nextPaymentMethod,
            paymentTimestamp: nextPaymentTimestamp,
            paymentNotes: nextPaymentNotes,
            notes: nextNotes,
            paidByUserId: nextPaidByUserId,
            expenseStatus: ExpenseStatus.ACTIVE
          }
        });

        await tx.auditLog.create({
          data: {
            tenantId: input.tenantId,
            userId: input.userId,
            action: "EXPENSE_UPDATED",
            entityType: "expense",
            entityId: existing.id,
            oldValue: {
              categoryId: existing.categoryId,
              amount: existing.amount.toString(),
              expenseDate: existing.expenseDate.toISOString()
            } as never,
            newValue: {
              categoryId: nextCategoryId,
              amount: nextAmount.toString(),
              expenseDate: nextExpenseDate.toISOString(),
              idempotencyKey: input.idempotencyKey
            } as never,
            ipAddress: input.ipAddress
          }
        });
      }

      const expense = await tx.expense.findFirstOrThrow({
        where: { tenantId: input.tenantId, id: input.expenseId },
        include: {
          plant: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
          createdByUser: { select: { id: true, fullName: true } },
          paidByUser: { select: { id: true, fullName: true } }
        }
      });
      return { expense, reused: false };
    });
  }
}
