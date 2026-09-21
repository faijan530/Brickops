import { Prisma, LabourEntryMode, LabourWorkType, LabourLedgerEntryType, ExpensePaymentMethod, CashierLedgerTransactionType, CashierLedgerStatus, LabourWorkStatus, LabourPaymentStatus } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";

export class LabourRepository {
  private async applyProductionLabourCost(
    tx: Prisma.TransactionClient,
    input: {
      tenantId: string;
      plantId: string;
      productionId: string;
      workEntryId: string;
      labourId: string;
      labourName: string;
      workDate: Date;
      amount: Prisma.Decimal;
      reverse?: boolean;
      reason?: string;
    }
  ) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`production-cost:${input.tenantId}:${input.productionId}`}, 0))`;

    const production = await tx.production.findFirst({
      where: {
        tenantId: input.tenantId,
        id: input.productionId,
        plantId: input.plantId
      },
      select: {
        id: true,
        quantityProduced: true,
        costSnapshot: true
      }
    });
    if (!production) {
      throw new AppError(
        "Linked production was not found in the selected plant",
        400,
        "LABOUR_PRODUCTION_INVALID"
      );
    }
    if (!production.costSnapshot) {
      throw new AppError(
        "Production cost snapshot is unavailable for this production",
        409,
        "PRODUCTION_COST_SNAPSHOT_UNAVAILABLE"
      );
    }

    const snapshot = production.costSnapshot;
    const currentLabourCost = snapshot.labourCost ?? new Prisma.Decimal(0);
    const nextLabourCost = input.reverse
      ? currentLabourCost.sub(input.amount)
      : currentLabourCost.add(input.amount);

    if (nextLabourCost.lt(0)) {
      throw new AppError(
        "Production labour cost cannot become negative",
        409,
        "PRODUCTION_LABOUR_COST_CONFLICT"
      );
    }

    const directExpenseCost = snapshot.directExpenseCost ?? new Prisma.Decimal(0);
    const totalDirectCost = snapshot.totalMaterialCost.add(nextLabourCost).add(directExpenseCost);
    const directCostPerBrick = production.quantityProduced.gt(0)
      ? totalDirectCost.div(production.quantityProduced).toDecimalPlaces(4)
      : new Prisma.Decimal(0);

    const existingBreakdown: Array<Record<string, unknown>> = Array.isArray(snapshot.labourBreakdown)
      ? snapshot.labourBreakdown.map((row) =>
          row && typeof row === "object" && !Array.isArray(row)
            ? { ...(row as Record<string, unknown>) }
            : { value: row }
        )
      : [];

    let labourBreakdown: Array<Record<string, unknown>>;
    if (input.reverse) {
      labourBreakdown = existingBreakdown.map((row) =>
        row.workEntryId === input.workEntryId
          ? {
              ...row,
              status: "REVERSED",
              reversedAt: new Date().toISOString(),
              reversalReason: input.reason ?? null
            }
          : row
      );
    } else {
      labourBreakdown = [
        ...existingBreakdown,
        {
          workEntryId: input.workEntryId,
          labourId: input.labourId,
          labourName: input.labourName,
          workDate: input.workDate.toISOString(),
          amount: input.amount.toDecimalPlaces(2).toString(),
          status: "ACTIVE",
          linkedAt: new Date().toISOString()
        }
      ];
    }

    await tx.productionCostSnapshot.update({
      where: { productionId: input.productionId },
      data: {
        labourCost: nextLabourCost.toDecimalPlaces(2),
        totalDirectCost: totalDirectCost.toDecimalPlaces(2),
        directCostPerBrick,
        labourBreakdown: labourBreakdown as never,
        calculationVersion: 2,
        costCoverage: "MATERIAL_PLUS_LINKED_LABOUR"
      }
    });
  }

  findLabourById(tenantId: string, id: string) {
    return prisma.labour.findFirst({
      where: { tenantId, id, deletedAt: null },
      include: {
        plant: { select: { id: true, name: true } },
        defaultCategory: { select: { id: true, name: true } },
        defaultLabourCategory: { select: { id: true, name: true } },
        createdByUser: { select: { id: true, fullName: true } },
        accountSummary: true
      }
    });
  }

  findCategoryById(tenantId: string, categoryId: string) {
    return prisma.labourCategory.findFirst({
      where: { tenantId, id: categoryId, deletedAt: null, status: "ACTIVE" }
    });
  }

  findWorkEntryById(tenantId: string, id: string) {
    return prisma.labourWorkEntry.findFirst({
      where: { tenantId, id }
    });
  }

  findPaymentById(tenantId: string, id: string) {
    return prisma.labourPayment.findFirst({
      where: { tenantId, id }
    });
  }

  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({
      where: { tenantId, userId, isActive: true },
      select: { plantId: true }
    });
  }

  async listLabours(input: {
    tenantId: string;
    page: number;
    pageSize: number;
    plantId?: string;
    status?: string;
    search?: string;
    allowedPlantIds?: string[];
  }) {
    const where: Prisma.LabourWhereInput = {
      tenantId: input.tenantId,
      deletedAt: null,
      ...(input.plantId ? { plantId: input.plantId } : input.allowedPlantIds ? { plantId: { in: input.allowedPlantIds } } : {}),
      ...(input.status === "ACTIVE" ? { status: "ACTIVE" } : input.status === "INACTIVE" ? { status: "INACTIVE" } : {}),
      ...(input.search
        ? {
            OR: [
              { name: { contains: input.search, mode: "insensitive" } },
              { mobile: { contains: input.search, mode: "insensitive" } }
            ]
          }
        : {})
    };

    const [items, total] = await Promise.all([
      prisma.labour.findMany({
        where,
        include: {
          plant: { select: { id: true, name: true } },
          defaultCategory: { select: { id: true, name: true } },
          defaultLabourCategory: { select: { id: true, name: true } },
          accountSummary: true
        },
        orderBy: [{ name: "asc" }, { createdAt: "desc" }],
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize
      }),
      prisma.labour.count({ where })
    ]);

    return { items, total, page: input.page, pageSize: input.pageSize, totalPages: Math.ceil(total / input.pageSize) };
  }

  async createLabour(input: {
    tenantId: string;
    plantId: string;
    name: string;
    mobile?: string | null;
    defaultCategoryId?: string | null;
    defaultDailyRate?: Prisma.Decimal | null;
    openingBalance: Prisma.Decimal;
    joiningDate?: Date | null;
    address?: string | null;
    remarks?: string | null;
    userId: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      let targetLabourCategoryId: string | null = null;

      if (input.defaultCategoryId) {
        const labourCat = await tx.labourCategory.findFirst({
          where: { tenantId: input.tenantId, id: input.defaultCategoryId, deletedAt: null }
        });
        if (!labourCat) {
          throw new AppError("Selected default work category not found", 404, "CATEGORY_NOT_FOUND");
        }
        targetLabourCategoryId = labourCat.id;
      }

      const labour = await tx.labour.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          name: input.name,
          mobile: input.mobile || null,
          defaultCategoryId: null,
          defaultLabourCategoryId: targetLabourCategoryId,
          defaultDailyRate: input.defaultDailyRate || null,
          openingBalance: input.openingBalance,
          joiningDate: input.joiningDate || null,
          address: input.address || null,
          remarks: input.remarks || null,
          status: "ACTIVE",
          createdBy: input.userId
        }
      });

      const accountSummary = await tx.labourAccountSummary.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          labourId: labour.id,
          openingBalance: input.openingBalance,
          totalWorkAmount: new Prisma.Decimal(0),
          totalPaidAmount: new Prisma.Decimal(0),
          currentOutstanding: input.openingBalance
        }
      });

      if (input.openingBalance.gt(0)) {
        await tx.labourLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: input.plantId,
            labourId: labour.id,
            entryType: LabourLedgerEntryType.OPENING_BALANCE,
            referenceType: "LABOUR_MASTER",
            referenceId: labour.id,
            workAmount: input.openingBalance,
            paidAmount: new Prisma.Decimal(0),
            balanceAfter: input.openingBalance,
            transactionDate: input.joiningDate || new Date(),
            remarks: input.remarks ? `Opening Balance - ${input.remarks}` : "Opening Balance",
            createdBy: input.userId,
            idempotencyKey: `${input.tenantId}:LABOUR_OPENING_BALANCE:${labour.id}`
          }
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "LABOUR_CREATED",
          entityType: "labour",
          entityId: labour.id,
          newValue: labour as never,
          ipAddress: input.ipAddress
        }
      });

      return { labour, accountSummary };
    });
  }

  async updateLabour(input: {
    tenantId: string;
    id: string;
    name?: string;
    mobile?: string | null;
    defaultCategoryId?: string | null;
    defaultDailyRate?: Prisma.Decimal | null;
    joiningDate?: Date | null;
    address?: string | null;
    remarks?: string | null;
    status?: "ACTIVE" | "INACTIVE";
    userId: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.labour.findFirst({
        where: { tenantId: input.tenantId, id: input.id, deletedAt: null }
      });
      if (!existing) throw new AppError("Labourer not found", 404, "LABOUR_NOT_FOUND");

      let targetLabourCategoryId: string | null | undefined = undefined;

      if (input.defaultCategoryId !== undefined) {
        if (!input.defaultCategoryId) {
          targetLabourCategoryId = null;
        } else {
          const labourCat = await tx.labourCategory.findFirst({
            where: { tenantId: input.tenantId, id: input.defaultCategoryId, deletedAt: null }
          });
          if (!labourCat) {
            throw new AppError("Selected default work category not found", 404, "CATEGORY_NOT_FOUND");
          }
          targetLabourCategoryId = labourCat.id;
        }
      }

      const updated = await tx.labour.update({
        where: { id: existing.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.mobile !== undefined ? { mobile: input.mobile } : {}),
          ...(targetLabourCategoryId !== undefined ? { defaultLabourCategoryId: targetLabourCategoryId, defaultCategoryId: targetLabourCategoryId ? null : undefined } : {}),
          ...(input.defaultDailyRate !== undefined ? { defaultDailyRate: input.defaultDailyRate } : {}),
          ...(input.joiningDate !== undefined ? { joiningDate: input.joiningDate } : {}),
          ...(input.address !== undefined ? { address: input.address } : {}),
          ...(input.remarks !== undefined ? { remarks: input.remarks } : {}),
          ...(input.status !== undefined ? { status: input.status } : {})
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "LABOUR_UPDATED",
          entityType: "labour",
          entityId: updated.id,
          oldValue: existing as never,
          newValue: updated as never,
          ipAddress: input.ipAddress
        }
      });

      return updated;
    });
  }

  async createWorkEntry(input: {
    tenantId: string;
    plantId: string;
    labourId: string;
    productionId?: string;
    workDate: Date;
    categoryId: string;
    entryMode?: LabourEntryMode;
    workType: LabourWorkType;
    rate: Prisma.Decimal;
    calculatedAmount: Prisma.Decimal;
    finalAmount: Prisma.Decimal;
    remarks?: string | null;
    idempotencyKey?: string | null;
    userId: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      if (input.idempotencyKey) {
        const existing = await tx.labourWorkEntry.findFirst({
          where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey }
        });
        if (existing) return { entry: existing, reused: true };
      }

      const labour = await tx.labour.findFirst({
        where: { tenantId: input.tenantId, id: input.labourId, deletedAt: null }
      });
      if (!labour) throw new AppError("Labourer not found", 404, "LABOUR_NOT_FOUND");
      if (labour.status !== "ACTIVE") throw new AppError("Labourer is inactive", 400, "LABOUR_INACTIVE");
      if (labour.plantId !== input.plantId) throw new AppError("Labourer plant mismatch", 400, "LABOUR_PLANT_MISMATCH");

      const category = await tx.labourCategory.findFirst({
        where: { tenantId: input.tenantId, id: input.categoryId, deletedAt: null, status: "ACTIVE" }
      });
      if (!category) throw new AppError("Labour category not found or inactive", 404, "CATEGORY_NOT_FOUND");

      const mode = input.entryMode || LabourEntryMode.DAY_WISE;
      const entry = await tx.labourWorkEntry.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          labourId: input.labourId,
          productionId: input.productionId ?? null,
          workDate: input.workDate,
          labourCategoryId: category.id,
          categoryId: null,
          entryMode: mode,
          workType: input.workType,
          rate: input.rate,
          calculatedAmount: input.calculatedAmount,
          finalAmount: input.finalAmount,
          remarks: input.remarks || null,
          status: "ACTIVE",
          idempotencyKey: input.idempotencyKey || null,
          createdBy: input.userId
        }
      });

      const summary = await tx.labourAccountSummary.upsert({
        where: { labourId: input.labourId },
        create: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          labourId: input.labourId,
          openingBalance: new Prisma.Decimal(0),
          totalWorkAmount: input.finalAmount,
          totalPaidAmount: new Prisma.Decimal(0),
          currentOutstanding: input.finalAmount,
          lastWorkDate: input.workDate
        },
        update: {
          totalWorkAmount: { increment: input.finalAmount },
          currentOutstanding: { increment: input.finalAmount },
          lastWorkDate: input.workDate
        }
      });

      if (input.productionId) {
        await this.applyProductionLabourCost(tx, {
          tenantId: input.tenantId,
          plantId: input.plantId,
          productionId: input.productionId,
          workEntryId: entry.id,
          labourId: labour.id,
          labourName: labour.name,
          workDate: input.workDate,
          amount: input.finalAmount
        });
      }

      const ledgerRemarks = input.remarks || (mode === LabourEntryMode.CUSTOM_WORK ? `${category.name} - Custom Work` : `${category.name} - ${input.workType}`);

      const ledger = await tx.labourLedger.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          labourId: input.labourId,
          entryType: LabourLedgerEntryType.WORK,
          referenceType: "LABOUR_WORK",
          referenceId: entry.id,
          workAmount: input.finalAmount,
          paidAmount: new Prisma.Decimal(0),
          balanceAfter: summary.currentOutstanding,
          transactionDate: input.workDate,
          remarks: ledgerRemarks,
          createdBy: input.userId,
          idempotencyKey: input.idempotencyKey ? `${input.idempotencyKey}:ledger` : `${input.tenantId}:WORK:${entry.id}:POST`
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "LABOUR_WORK_ENTRY_CREATED",
          entityType: "labour_work_entry",
          entityId: entry.id,
          newValue: entry as never,
          ipAddress: input.ipAddress
        }
      });

      return { entry, ledger, summary, reused: false };
    });
  }

  async createBulkWorkEntries(input: {
    tenantId: string;
    plantId: string;
    workDate: Date;
    categoryId: string;
    entries: Array<{
      labourId: string;
      entryMode?: LabourEntryMode;
      workType: LabourWorkType;
      rate: Prisma.Decimal;
      calculatedAmount: Prisma.Decimal;
      finalAmount: Prisma.Decimal;
      remarks?: string | null;
    }>;
    idempotencyKey?: string | null;
    userId: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      if (input.idempotencyKey) {
        const existing = await tx.labourWorkEntry.findFirst({
          where: { tenantId: input.tenantId, idempotencyKey: `${input.idempotencyKey}:0` }
        });
        if (existing) return { count: input.entries.length, reused: true };
      }

      const labourCat = await tx.labourCategory.findFirst({
        where: { tenantId: input.tenantId, id: input.categoryId, deletedAt: null }
      });
      if (!labourCat) throw new AppError("Selected Labour Category was not found.", 404, "CATEGORY_NOT_FOUND");
      if (labourCat.status !== "ACTIVE") throw new AppError("Selected Labour Category is inactive.", 400, "CATEGORY_INACTIVE");

      const targetLabourCategoryId = labourCat.id;

      const createdEntries = [];
      for (let i = 0; i < input.entries.length; i++) {
        const item = input.entries[i];
        const labour = await tx.labour.findFirst({
          where: { tenantId: input.tenantId, id: item.labourId, deletedAt: null }
        });
        if (!labour) throw new AppError(`Labourer not found for ID ${item.labourId}`, 404, "LABOUR_NOT_FOUND");
        if (labour.status !== "ACTIVE") throw new AppError(`Labourer ${labour.name} is inactive`, 400, "LABOUR_INACTIVE");
        if (labour.plantId !== input.plantId) throw new AppError(`Labourer ${labour.name} plant mismatch`, 400, "LABOUR_PLANT_MISMATCH");

        const rowMode = item.entryMode || LabourEntryMode.DAY_WISE;
        const rowKey = input.idempotencyKey ? `${input.idempotencyKey}:${i}` : null;
        const entry = await tx.labourWorkEntry.create({
          data: {
            tenantId: input.tenantId,
            plantId: input.plantId,
            labourId: item.labourId,
            workDate: input.workDate,
            categoryId: null,
            labourCategoryId: targetLabourCategoryId,
            entryMode: rowMode,
            workType: item.workType,
            rate: item.rate,
            calculatedAmount: item.calculatedAmount,
            finalAmount: item.finalAmount,
            remarks: item.remarks || null,
            status: "ACTIVE",
            idempotencyKey: rowKey,
            createdBy: input.userId
          }
        });

        const summary = await tx.labourAccountSummary.upsert({
          where: { labourId: item.labourId },
          create: {
            tenantId: input.tenantId,
            plantId: input.plantId,
            labourId: item.labourId,
            openingBalance: new Prisma.Decimal(0),
            totalWorkAmount: item.finalAmount,
            totalPaidAmount: new Prisma.Decimal(0),
            currentOutstanding: item.finalAmount,
            lastWorkDate: input.workDate
          },
          update: {
            totalWorkAmount: { increment: item.finalAmount },
            currentOutstanding: { increment: item.finalAmount },
            lastWorkDate: input.workDate
          }
        });

        const catName = labourCat?.name || "Labour Work";
        const rowRemarks = item.remarks || (rowMode === LabourEntryMode.CUSTOM_WORK ? `${catName} - Custom Work` : `${catName} - ${item.workType}`);

        await tx.labourLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: input.plantId,
            labourId: item.labourId,
            entryType: LabourLedgerEntryType.WORK,
            referenceType: "LABOUR_WORK",
            referenceId: entry.id,
            workAmount: item.finalAmount,
            paidAmount: new Prisma.Decimal(0),
            balanceAfter: summary.currentOutstanding,
            transactionDate: input.workDate,
            remarks: rowRemarks,
            createdBy: input.userId,
            idempotencyKey: rowKey ? `${rowKey}:ledger` : `${input.tenantId}:WORK:${entry.id}:POST`
          }
        });

        createdEntries.push(entry);
      }

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "LABOUR_BULK_WORK_ENTRY_CREATED",
          entityType: "labour_work_entry",
          entityId: createdEntries[0]?.id || null,
          newValue: { count: createdEntries.length, categoryId: input.categoryId, plantId: input.plantId } as never,
          ipAddress: input.ipAddress
        }
      });

      return { count: createdEntries.length, reused: false };
    });
  }

  async reverseWorkEntry(input: {
    tenantId: string;
    workEntryId: string;
    reason: string;
    userId: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const entry = await tx.labourWorkEntry.findFirst({
        where: { tenantId: input.tenantId, id: input.workEntryId }
      });
      if (!entry) throw new AppError("Labour work entry not found", 404, "WORK_ENTRY_NOT_FOUND");
      if (entry.status === "REVERSED") throw new AppError("Work entry is already reversed", 409, "TRANSACTION_ALREADY_REVERSED");

      const summary = await tx.labourAccountSummary.findUnique({
        where: { labourId: entry.labourId }
      });
      if (!summary) throw new AppError("Labour account summary not found", 404, "SUMMARY_NOT_FOUND");

      const updatedSummary = await tx.labourAccountSummary.update({
        where: { id: summary.id },
        data: {
          totalWorkAmount: { decrement: entry.finalAmount },
          currentOutstanding: { decrement: entry.finalAmount }
        }
      });

      await tx.labourWorkEntry.update({
        where: { id: entry.id },
        data: { status: "REVERSED" }
      });

      if (entry.productionId) {
        const labour = await tx.labour.findUnique({
          where: { id: entry.labourId },
          select: { id: true, name: true }
        });
        if (!labour) throw new AppError("Labourer not found", 404, "LABOUR_NOT_FOUND");
        await this.applyProductionLabourCost(tx, {
          tenantId: input.tenantId,
          plantId: entry.plantId,
          productionId: entry.productionId,
          workEntryId: entry.id,
          labourId: entry.labourId,
          labourName: labour.name,
          workDate: entry.workDate,
          amount: entry.finalAmount,
          reverse: true,
          reason: input.reason
        });
      }

      const ledger = await tx.labourLedger.create({
        data: {
          tenantId: input.tenantId,
          plantId: entry.plantId,
          labourId: entry.labourId,
          entryType: LabourLedgerEntryType.WORK_REVERSAL,
          referenceType: "LABOUR_WORK",
          referenceId: entry.id,
          workAmount: new Prisma.Decimal(0).sub(entry.finalAmount),
          paidAmount: new Prisma.Decimal(0),
          balanceAfter: updatedSummary.currentOutstanding,
          transactionDate: new Date(),
          remarks: `Reversal: ${input.reason}`,
          createdBy: input.userId,
          idempotencyKey: `${input.tenantId}:WORK_REVERSAL:${entry.id}`
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "LABOUR_WORK_ENTRY_REVERSED",
          entityType: "labour_work_entry",
          entityId: entry.id,
          oldValue: entry as never,
          newValue: { reason: input.reason, reversedBy: input.userId } as never,
          ipAddress: input.ipAddress
        }
      });

      return { success: true, ledger };
    });
  }

  async listWorkEntries(input: {
    tenantId: string;
    page: number;
    pageSize: number;
    plantId?: string;
    labourId?: string;
    productionId?: string;
    categoryId?: string;
    entryMode?: LabourEntryMode;
    fromDate?: string;
    toDate?: string;
    allowedPlantIds?: string[];
  }) {
    const where: Prisma.LabourWorkEntryWhereInput = {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : input.allowedPlantIds ? { plantId: { in: input.allowedPlantIds } } : {}),
      ...(input.labourId ? { labourId: input.labourId } : {}),
      ...(input.productionId ? { productionId: input.productionId } : {}),
      ...(input.categoryId ? { OR: [{ labourCategoryId: input.categoryId }, { categoryId: input.categoryId }] } : {}),
      ...(input.entryMode ? { entryMode: input.entryMode } : {}),
      ...(input.fromDate || input.toDate
        ? {
            workDate: {
              ...(input.fromDate ? { gte: new Date(input.fromDate) } : {}),
              ...(input.toDate ? { lte: new Date(input.toDate) } : {})
            }
          }
        : {})
    };

    const [items, total] = await Promise.all([
      prisma.labourWorkEntry.findMany({
        where,
        include: {
          labour: { select: { id: true, name: true, mobile: true } },
          production: { select: { id: true, productionDate: true, quantityProduced: true } },
          plant: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
          labourCategory: { select: { id: true, name: true } },
          createdByUser: { select: { id: true, fullName: true } }
        },
        orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize
      }),
      prisma.labourWorkEntry.count({ where })
    ]);

    return { items, total, page: input.page, pageSize: input.pageSize, totalPages: Math.ceil(total / input.pageSize) };
  }

  async createPayment(input: {
    tenantId: string;
    plantId: string;
    labourId: string;
    paymentDate: Date;
    amount: Prisma.Decimal;
    paymentMethod: ExpensePaymentMethod;
    cashierId?: string | null;
    remarks?: string | null;
    idempotencyKey?: string | null;
    userId: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      if (input.idempotencyKey) {
        const existing = await tx.labourPayment.findFirst({
          where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey }
        });
        if (existing) return { payment: existing, reused: true };
      }

      const labour = await tx.labour.findFirst({
        where: { tenantId: input.tenantId, id: input.labourId, deletedAt: null }
      });
      if (!labour) throw new AppError("Labourer not found", 404, "LABOUR_NOT_FOUND");
      if (labour.status !== "ACTIVE") throw new AppError("Labourer is inactive", 400, "LABOUR_INACTIVE");
      if (labour.plantId !== input.plantId) throw new AppError("Labourer plant mismatch", 400, "LABOUR_PLANT_MISMATCH");

      let cashier = null;
      if (input.cashierId) {
        cashier = await tx.cashier.findFirst({
          where: {
            tenantId: input.tenantId,
            id: input.cashierId,
            isActive: true
          },
          include: { user: true }
        });

        if (!cashier) throw new AppError("Active cashier not found", 404, "CASHIER_NOT_FOUND");
        if (!cashier.user || cashier.user.deletedAt !== null || cashier.user.status !== "ACTIVE") {
          throw new AppError("Cashier user is inactive or deleted", 400, "CASHIER_USER_INACTIVE");
        }
        if (cashier.plantId !== input.plantId) {
          throw new AppError("Selected cashier is not assigned to this plant", 400, "CASHIER_PLANT_MISMATCH");
        }
      }

      const payment = await tx.labourPayment.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          labourId: input.labourId,
          paymentDate: input.paymentDate,
          amount: input.amount,
          paymentMethod: input.paymentMethod,
          cashierId: input.cashierId || null,
          remarks: input.remarks || null,
          status: "ACTIVE",
          idempotencyKey: input.idempotencyKey || null,
          createdBy: input.userId
        }
      });

      const summary = await tx.labourAccountSummary.upsert({
        where: { labourId: input.labourId },
        create: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          labourId: input.labourId,
          openingBalance: new Prisma.Decimal(0),
          totalWorkAmount: new Prisma.Decimal(0),
          totalPaidAmount: input.amount,
          currentOutstanding: new Prisma.Decimal(0).sub(input.amount),
          lastPaymentDate: input.paymentDate
        },
        update: {
          totalPaidAmount: { increment: input.amount },
          currentOutstanding: { decrement: input.amount },
          lastPaymentDate: input.paymentDate
        }
      });

      const ledger = await tx.labourLedger.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          labourId: input.labourId,
          entryType: LabourLedgerEntryType.PAYMENT,
          referenceType: "LABOUR_PAYMENT",
          referenceId: payment.id,
          workAmount: new Prisma.Decimal(0),
          paidAmount: input.amount,
          balanceAfter: summary.currentOutstanding,
          transactionDate: input.paymentDate,
          remarks: input.remarks || `Labour Payment - ${input.paymentMethod}`,
          createdBy: input.userId,
          idempotencyKey: input.idempotencyKey ? `${input.idempotencyKey}:ledger` : `${input.tenantId}:PAYMENT:${payment.id}:POST`
        }
      });

      if (cashier) {
        await tx.cashierLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: cashier.plantId,
            cashierId: cashier.id,
            transactionType: CashierLedgerTransactionType.LABOUR_PAYMENT,
            referenceType: "LABOUR_PAYMENT",
            referenceId: payment.id,
            creditAmount: new Prisma.Decimal(0),
            debitAmount: input.amount,
            transactionDate: input.paymentDate,
            status: CashierLedgerStatus.ACTIVE,
            remarks: input.remarks ?? `Labour Payment: ${labour.name}`,
            createdBy: input.userId,
            idempotencyKey: `${input.tenantId}:LABOUR_PAYMENT:${payment.id}:POST`
          }
        });

        await tx.auditLog.create({
          data: {
            tenantId: input.tenantId,
            userId: input.userId,
            action: "LABOUR_PAYMENT_CASHIER_DEBIT_POSTED",
            entityType: "cashier_ledger",
            entityId: cashier.id,
            newValue: {
              labourPaymentId: payment.id,
              labourId: input.labourId,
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
          userId: input.userId,
          action: "LABOUR_PAYMENT_CREATED",
          entityType: "labour_payment",
          entityId: payment.id,
          newValue: payment as never,
          ipAddress: input.ipAddress
        }
      });

      return { payment, ledger, summary, reused: false };
    });
  }

  async reversePayment(input: {
    tenantId: string;
    paymentId: string;
    reason: string;
    userId: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const payment = await tx.labourPayment.findFirst({
        where: { tenantId: input.tenantId, id: input.paymentId }
      });
      if (!payment) throw new AppError("Labour payment not found", 404, "PAYMENT_NOT_FOUND");
      if (payment.status === "REVERSED") throw new AppError("Payment is already reversed", 409, "TRANSACTION_ALREADY_REVERSED");

      const summary = await tx.labourAccountSummary.findUnique({
        where: { labourId: payment.labourId }
      });
      if (!summary) throw new AppError("Labour account summary not found", 404, "SUMMARY_NOT_FOUND");

      const updatedSummary = await tx.labourAccountSummary.update({
        where: { id: summary.id },
        data: {
          totalPaidAmount: { decrement: payment.amount },
          currentOutstanding: { increment: payment.amount }
        }
      });

      await tx.labourPayment.update({
        where: { id: payment.id },
        data: { status: "REVERSED" }
      });

      const ledger = await tx.labourLedger.create({
        data: {
          tenantId: input.tenantId,
          plantId: payment.plantId,
          labourId: payment.labourId,
          entryType: LabourLedgerEntryType.PAYMENT_REVERSAL,
          referenceType: "LABOUR_PAYMENT",
          referenceId: payment.id,
          workAmount: new Prisma.Decimal(0),
          paidAmount: new Prisma.Decimal(0).sub(payment.amount),
          balanceAfter: updatedSummary.currentOutstanding,
          transactionDate: new Date(),
          remarks: `Payment Reversal: ${input.reason}`,
          createdBy: input.userId,
          idempotencyKey: `${input.tenantId}:PAYMENT_REVERSAL:${payment.id}`
        }
      });

      if (payment.cashierId) {
        const cashierLedgerEntry = await tx.cashierLedger.findFirst({
          where: {
            tenantId: input.tenantId,
            cashierId: payment.cashierId,
            referenceType: "LABOUR_PAYMENT",
            referenceId: payment.id,
            status: CashierLedgerStatus.ACTIVE
          }
        });

        if (cashierLedgerEntry) {
          await tx.cashierLedger.update({
            where: { id: cashierLedgerEntry.id },
            data: { status: CashierLedgerStatus.REVERSED }
          });

          await tx.cashierLedger.create({
            data: {
              tenantId: input.tenantId,
              plantId: cashierLedgerEntry.plantId,
              cashierId: payment.cashierId,
              transactionType: CashierLedgerTransactionType.LABOUR_PAYMENT_REVERSAL,
              referenceType: "LABOUR_PAYMENT",
              referenceId: payment.id,
              creditAmount: cashierLedgerEntry.debitAmount,
              debitAmount: new Prisma.Decimal(0),
              transactionDate: new Date(),
              status: CashierLedgerStatus.REVERSED,
              remarks: `Labour payment reversal: ${input.reason}`,
              createdBy: input.userId,
              reversalOfLedgerId: cashierLedgerEntry.id,
              idempotencyKey: `${input.tenantId}:LABOUR_PAYMENT:${payment.id}:REVERSE`
            }
          });

          await tx.auditLog.create({
            data: {
              tenantId: input.tenantId,
              userId: input.userId,
              action: "LABOUR_PAYMENT_CASHIER_REVERSAL_POSTED",
              entityType: "cashier_ledger",
              entityId: payment.cashierId,
              newValue: {
                labourPaymentId: payment.id,
                labourId: payment.labourId,
                cashierId: payment.cashierId,
                amount: cashierLedgerEntry.debitAmount.toString(),
                reason: input.reason
              } as never,
              ipAddress: input.ipAddress
            }
          });
        }
      }

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "LABOUR_PAYMENT_REVERSED",
          entityType: "labour_payment",
          entityId: payment.id,
          oldValue: payment as never,
          newValue: { reason: input.reason, reversedBy: input.userId } as never,
          ipAddress: input.ipAddress
        }
      });

      return { success: true, ledger };
    });
  }

  async listPayments(input: {
    tenantId: string;
    page: number;
    pageSize: number;
    plantId?: string;
    labourId?: string;
    paymentMethod?: ExpensePaymentMethod;
    cashierId?: string;
    fromDate?: string;
    toDate?: string;
    allowedPlantIds?: string[];
  }) {
    const where: Prisma.LabourPaymentWhereInput = {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : input.allowedPlantIds ? { plantId: { in: input.allowedPlantIds } } : {}),
      ...(input.labourId ? { labourId: input.labourId } : {}),
      ...(input.paymentMethod ? { paymentMethod: input.paymentMethod } : {}),
      ...(input.cashierId ? { cashierId: input.cashierId } : {}),
      ...(input.fromDate || input.toDate
        ? {
            paymentDate: {
              ...(input.fromDate ? { gte: new Date(input.fromDate) } : {}),
              ...(input.toDate ? { lte: new Date(input.toDate) } : {})
            }
          }
        : {})
    };

    const [items, total] = await Promise.all([
      prisma.labourPayment.findMany({
        where,
        include: {
          labour: { select: { id: true, name: true, mobile: true } },
          plant: { select: { id: true, name: true } },
          cashier: { include: { user: { select: { id: true, fullName: true } } } },
          createdByUser: { select: { id: true, fullName: true } }
        },
        orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize
      }),
      prisma.labourPayment.count({ where })
    ]);

    return { items, total, page: input.page, pageSize: input.pageSize, totalPages: Math.ceil(total / input.pageSize) };
  }

  async getLedger(input: {
    tenantId: string;
    labourId: string;
    page: number;
    pageSize: number;
    fromDate?: string;
    toDate?: string;
    entryType?: string;
  }) {
    const where: Prisma.LabourLedgerWhereInput = {
      tenantId: input.tenantId,
      labourId: input.labourId,
      ...(input.entryType ? { entryType: input.entryType as LabourLedgerEntryType } : {}),
      ...(input.fromDate || input.toDate
        ? {
            transactionDate: {
              ...(input.fromDate ? { gte: new Date(input.fromDate) } : {}),
              ...(input.toDate ? { lte: new Date(input.toDate) } : {})
            }
          }
        : {})
    };

    const [items, total] = await Promise.all([
      prisma.labourLedger.findMany({
        where,
        include: {
          createdByUser: { select: { id: true, fullName: true } }
        },
        orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
        skip: (input.page - 1) * input.pageSize,
        take: input.pageSize
      }),
      prisma.labourLedger.count({ where })
    ]);

    const paymentIds = items
      .filter((i) => i.referenceType === "LABOUR_PAYMENT" && i.referenceId)
      .map((i) => i.referenceId as string);

    let paymentCashierMap: Record<string, string> = {};
    if (paymentIds.length > 0) {
      const payments = await prisma.labourPayment.findMany({
        where: { id: { in: paymentIds } },
        include: { cashier: { include: { user: { select: { fullName: true } } } } }
      });
      for (const p of payments) {
        if (p.cashier?.user?.fullName) {
          paymentCashierMap[p.id] = p.cashier.user.fullName;
        }
      }
    }

    const enrichedItems = items.map((item) => ({
      ...item,
      cashierName: item.referenceType === "LABOUR_PAYMENT" && item.referenceId ? (paymentCashierMap[item.referenceId] || null) : null
    }));

    return { items: enrichedItems, total, page: input.page, pageSize: input.pageSize, totalPages: Math.ceil(total / input.pageSize) };
  }

  async getOverview(tenantId: string, plantId?: string, allowedPlantIds?: string[]) {
    const plantWhere = plantId ? { plantId } : allowedPlantIds ? { plantId: { in: allowedPlantIds } } : {};
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const [activeCount, todayWorkAgg, todayWorkCount, todayPaymentAgg, totalOutstandingAgg, recentWork, recentPayments, topOutstanding] = await Promise.all([
      prisma.labour.count({
        where: { tenantId, deletedAt: null, status: "ACTIVE", ...plantWhere }
      }),
      prisma.labourWorkEntry.aggregate({
        where: { tenantId, status: "ACTIVE", workDate: { gte: todayStart, lte: todayEnd }, ...plantWhere },
        _sum: { finalAmount: true }
      }),
      prisma.labourWorkEntry.count({
        where: { tenantId, status: "ACTIVE", workDate: { gte: todayStart, lte: todayEnd }, ...plantWhere }
      }),
      prisma.labourPayment.aggregate({
        where: { tenantId, status: "ACTIVE", paymentDate: { gte: todayStart, lte: todayEnd }, ...plantWhere },
        _sum: { amount: true }
      }),
      prisma.labourAccountSummary.aggregate({
        where: { tenantId, ...plantWhere },
        _sum: { currentOutstanding: true }
      }),
      prisma.labourWorkEntry.findMany({
        where: { tenantId, ...plantWhere },
        include: {
          labour: { select: { id: true, name: true } },
          labourCategory: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } }
        },
        orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
        take: 5
      }),
      prisma.labourPayment.findMany({
        where: { tenantId, ...plantWhere },
        include: {
          labour: { select: { id: true, name: true } },
          cashier: { include: { user: { select: { id: true, fullName: true } } } }
        },
        orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
        take: 5
      }),
      prisma.labourAccountSummary.findMany({
        where: { tenantId, ...plantWhere },
        include: {
          labour: { select: { id: true, name: true, mobile: true, status: true } }
        },
        orderBy: { currentOutstanding: "desc" },
        take: 5
      })
    ]);

    return {
      activeLabourCount: activeCount,
      todayWorkedCount: todayWorkCount,
      todayWorkAmount: todayWorkAgg._sum.finalAmount ? Number(todayWorkAgg._sum.finalAmount) : 0,
      todayPaymentsAmount: todayPaymentAgg._sum.amount ? Number(todayPaymentAgg._sum.amount) : 0,
      totalOutstanding: totalOutstandingAgg._sum.currentOutstanding ? Number(totalOutstandingAgg._sum.currentOutstanding) : 0,
      recentWorkEntries: recentWork,
      recentPayments: recentPayments,
      highestOutstandingAccounts: topOutstanding
    };
  }

  async getOutstandingReport(tenantId: string, plantId?: string, allowedPlantIds?: string[]) {
    const plantWhere = plantId ? { plantId } : allowedPlantIds ? { plantId: { in: allowedPlantIds } } : {};
    return prisma.labourAccountSummary.findMany({
      where: { tenantId, ...plantWhere },
      include: {
        labour: { select: { id: true, name: true, mobile: true, status: true } },
        plant: { select: { id: true, name: true } }
      },
      orderBy: { currentOutstanding: "desc" }
    });
  }

  async getCategoryCostReport(tenantId: string, plantId?: string, fromDate?: string, toDate?: string, allowedPlantIds?: string[]) {
    const where: Prisma.LabourWorkEntryWhereInput = {
      tenantId,
      status: "ACTIVE",
      ...(plantId ? { plantId } : allowedPlantIds ? { plantId: { in: allowedPlantIds } } : {}),
      ...(fromDate || toDate
        ? {
            workDate: {
              ...(fromDate ? { gte: new Date(fromDate) } : {}),
              ...(toDate ? { lte: new Date(toDate) } : {})
            }
          }
        : {})
    };

    const group = await prisma.labourWorkEntry.groupBy({
      by: ["labourCategoryId", "categoryId"],
      where,
      _sum: { finalAmount: true },
      _count: { id: true }
    });

    const labourCatIds = Array.from(new Set(group.map((g) => g.labourCategoryId).filter(Boolean))) as string[];
    const expCatIds = Array.from(new Set(group.map((g) => g.categoryId).filter(Boolean))) as string[];

    const [labourCats, expCats] = await Promise.all([
      prisma.labourCategory.findMany({
        where: { tenantId, id: { in: labourCatIds } },
        select: { id: true, name: true }
      }),
      prisma.expenseCategory.findMany({
        where: { tenantId, id: { in: expCatIds } },
        select: { id: true, name: true }
      })
    ]);

    const categoryMap = new Map<string, string>();
    expCats.forEach((c) => categoryMap.set(c.id, c.name));
    labourCats.forEach((c) => categoryMap.set(c.id, c.name));

    return group.map((g) => {
      const catId = g.labourCategoryId || g.categoryId || "";
      return {
        categoryId: catId,
        categoryName: categoryMap.get(catId) || "Unknown",
        totalAmount: g._sum.finalAmount ? Number(g._sum.finalAmount) : 0,
        workCount: g._count.id
      };
    });
  }
}
