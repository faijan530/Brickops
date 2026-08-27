import { prisma } from "../../../core/prisma/client";
import { Prisma } from "@prisma/client";
import { assertOutstandingConsistent } from "../../customer-summary/service/reconciliation";

export class CustomerLedgerRepository {
  private linkedSaleIdFromNotes(value?: string | null) {
    if (!value) return null;
    const match = value.match(/sale\s+([0-9a-f-]{36})/i);
    return match?.[1] ?? null;
  }
  private isUuid(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  }

  private mapSaleDto(sale: any) {
    if (!sale) return null;
    return {
      id: sale.id,
      invoiceNumber: sale.invoiceNumber ?? null,
      salesDate: sale.salesDate,
      subtotalAmount: sale.subtotalAmount.toString(),
      transportCharge: sale.transportCharge ? sale.transportCharge.toString() : "0",
      taxableAmount: sale.taxableAmount ? sale.taxableAmount.toString() : "0",
      gstAmount: sale.gstAmount ? sale.gstAmount.toString() : "0",
      totalAmount: sale.totalAmount.toString(),
      paidAmount: sale.paidAmount ? sale.paidAmount.toString() : "0",
      dueAmount: sale.dueAmount ? sale.dueAmount.toString() : "0",
      salesStatus: sale.salesStatus,
      paymentStatus: sale.paymentStatus,
      transportNotes: sale.transportNotes ?? null,
      notes: sale.notes ?? null,
      plant: sale.plant ? { id: sale.plant.id, name: sale.plant.name } : null,
      items: (sale.items ?? []).map((item: any) => ({
        id: item.id,
        brickSizeId: item.brickSizeId,
        brickName: item.brickSize?.name ?? "Brick",
        brickCode: item.brickSize?.sizeLabel ?? "",
        quantity: item.quantity.toString(),
        rate: item.rate.toString(),
        amount: item.amount.toString()
      }))
    };
  }

  async listByCustomer(
    tenantId: string,
    customerId: string,
    filters: {
      entryType?: "SALE" | "PAYMENT" | "ADJUSTMENT";
      referenceType?: "SALE" | "ADJUSTMENT" | "PAYMENT";
      referenceId?: string;
      dateFrom?: Date;
      dateTo?: Date;
      search?: string;
    },
    page = 1,
    pageSize = 50
  ) {
    const search = filters.search?.trim();
    const where: Prisma.CustomerLedgerWhereInput = {
      tenantId,
      customerId,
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
      ,
      ...(search
        ? {
            OR: [
              { notes: { contains: search, mode: "insensitive" } },
              ...(this.isUuid(search) ? [{ referenceId: { equals: search } }] : []),
              { createdByUser: { fullName: { contains: search, mode: "insensitive" } } }
            ]
          }
        : {})
    };

    const [rows, total] = await Promise.all([
      prisma.customerLedger.findMany({
        where,
        include: {
          createdByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } }
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.customerLedger.count({ where })
    ]);

    const paymentReferenceIds = rows.filter((row) => row.referenceType === "PAYMENT" && row.referenceId).map((row) => row.referenceId as string);

    const saleReferenceIds = rows
      .map((row) => (row.referenceType === "SALE" && row.referenceId && this.isUuid(row.referenceId) ? row.referenceId : this.linkedSaleIdFromNotes(row.notes)))
      .filter((id): id is string => Boolean(id && this.isUuid(id)));

    const [paymentMeta, saleMeta] = await Promise.all([
      paymentReferenceIds.length
        ? prisma.customerPayment.findMany({
            where: { tenantId, id: { in: paymentReferenceIds } },
            select: {
              id: true,
              paymentMethod: true,
              paymentDate: true,
              notes: true,
              status: true,
              reversedAt: true,
              reversalReason: true,
              receivedByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } }
            }
          })
        : [],
      saleReferenceIds.length
        ? prisma.sale.findMany({
            where: { tenantId, id: { in: Array.from(new Set(saleReferenceIds)) } },
            include: {
              items: {
                include: {
                  brickSize: { select: { id: true, name: true, sizeLabel: true } }
                }
              },
              plant: { select: { id: true, name: true } }
            }
          })
        : []
    ]);

    const paymentMap = new Map(paymentMeta.map((row) => [row.id, row]));
    const saleMap = new Map(saleMeta.map((row) => [row.id, this.mapSaleDto(row)]));

    const enrichedRows = rows.map((row) => {
      const saleId = (row.referenceType === "SALE" && row.referenceId && this.isUuid(row.referenceId)) ? row.referenceId : this.linkedSaleIdFromNotes(row.notes);
      const saleDto = saleId ? saleMap.get(saleId) ?? null : null;

      if (row.referenceType === "PAYMENT" && row.referenceId) {
        const payment = paymentMap.get(row.referenceId);
        if (payment) {
          return {
            ...row,
            paymentMethod: payment.paymentMethod,
            paymentDate: payment.paymentDate,
            paymentStatus: payment.status,
            reversedAt: payment.reversedAt,
            reversalReason: payment.reversalReason,
            notes: payment.notes ?? row.notes,
            sale: saleDto,
            actor: row.createdByUser
              ? { id: row.createdByUser.id, fullName: row.createdByUser.fullName, role: row.createdByUser.role?.name ?? null }
              : null,
            receivedByUser: payment.receivedByUser
              ? { id: payment.receivedByUser.id, fullName: payment.receivedByUser.fullName, role: payment.receivedByUser.role?.name }
              : null
          };
        }
      }

      return {
        ...row,
        sale: saleDto,
        actor: row.createdByUser
          ? { id: row.createdByUser.id, fullName: row.createdByUser.fullName, role: row.createdByUser.role?.name ?? null }
          : null
      };
    });

    const normalizedRows = enrichedRows.map((row) => ({
      ...row,
      linkedSaleId:
        row.referenceType === "SALE"
          ? row.referenceId ?? this.linkedSaleIdFromNotes(row.notes)
          : this.linkedSaleIdFromNotes(row.notes),
      actor: "actor" in row
        ? row.actor
        : row.createdByUser
        ? { id: row.createdByUser.id, fullName: row.createdByUser.fullName, role: row.createdByUser.role?.name ?? null }
        : null
    }));

    return { rows: normalizedRows, total, page, pageSize };
  }

  async findById(tenantId: string, customerId: string, ledgerId: string) {
    const row = await prisma.customerLedger.findFirst({
      where: { tenantId, customerId, id: ledgerId },
      include: { createdByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } } }
    });
    if (!row) return null;

    if (row.referenceType === "PAYMENT" && row.referenceId) {
      const payment = await prisma.customerPayment.findFirst({
        where: { tenantId, id: row.referenceId },
        include: { receivedByUser: { select: { id: true, fullName: true, role: { select: { name: true } } } } }
      });
      const saleId = this.linkedSaleIdFromNotes(payment?.notes ?? row.notes);
      const sale = saleId
        ? await prisma.sale.findFirst({
            where: { tenantId, id: saleId },
            include: {
              items: {
                include: {
                  brickSize: { select: { id: true, name: true, sizeLabel: true } }
                }
              },
              plant: { select: { id: true, name: true } }
            }
          })
        : null;

      return {
        ...row,
        linkedSaleId: saleId,
        sale: this.mapSaleDto(sale),
        paymentMethod: payment?.paymentMethod,
        paymentDate: payment?.paymentDate,
        paymentStatus: payment?.status,
        reversedAt: payment?.reversedAt,
        reversalReason: payment?.reversalReason,
        actor: row.createdByUser ? { id: row.createdByUser.id, fullName: row.createdByUser.fullName, role: row.createdByUser.role?.name ?? null } : null,
        receivedByUser: payment?.receivedByUser
          ? { id: payment.receivedByUser.id, fullName: payment.receivedByUser.fullName, role: payment.receivedByUser.role?.name ?? null }
          : null
      };
    }

    const saleId = row.referenceType === "SALE" && row.referenceId && this.isUuid(row.referenceId) ? row.referenceId : this.linkedSaleIdFromNotes(row.notes);
    const sale = saleId
      ? await prisma.sale.findFirst({
          where: { tenantId, id: saleId },
          include: {
            items: {
              include: {
                brickSize: { select: { id: true, name: true, sizeLabel: true } }
              }
            },
            plant: { select: { id: true, name: true } }
          }
        })
      : null;

    return {
      ...row,
      linkedSaleId: saleId,
      sale: this.mapSaleDto(sale),
      actor: row.createdByUser ? { id: row.createdByUser.id, fullName: row.createdByUser.fullName, role: row.createdByUser.role?.name ?? null } : null
    };
  }

  createAdjustmentWithSummary(input: {
    tenantId: string;
    customerId: string;
    createdBy: string;
    amount: Prisma.Decimal;
    direction: "DEBIT" | "CREDIT";
    adjustmentDate: Date;
    notes?: string;
    idempotencyKey?: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      if (input.idempotencyKey) {
        const existingPayment = await tx.customerPayment.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
        if (existingPayment) {
          const existingLedger = await tx.customerLedger.findFirst({ where: { tenantId: input.tenantId, referenceId: existingPayment.id, referenceType: "ADJUSTMENT" } });
          if (existingLedger) return { ledger: existingLedger, reused: true };
        }
      }

      const existingSummary = await tx.customerAccountSummary.findFirst({ where: { tenantId: input.tenantId, customerId: input.customerId } });

      const payment = await tx.customerPayment.create({
        data: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          amount: input.amount,
          paymentMethod: "CASH",
          paymentDate: input.adjustmentDate,
          receivedByUserId: input.createdBy,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey
        }
      });

      let nextBalance: Prisma.Decimal;
      if (input.direction === "DEBIT") {
        if (existingSummary) {
          const availableAdv = existingSummary.availableAdvance;
          const advanceToApply = availableAdv.gt(0) ? Prisma.Decimal.min(availableAdv, input.amount) : new Prisma.Decimal(0);
          await tx.customerAccountSummary.update({
            where: { id: existingSummary.id },
            data: {
              totalSales: { increment: input.amount },
              currentOutstanding: { increment: input.amount.sub(advanceToApply) },
              availableAdvance: { decrement: advanceToApply },
              lastSaleDate: input.adjustmentDate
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
              totalSales: input.amount,
              totalReceived: new Prisma.Decimal(0),
              currentOutstanding: input.amount,
              availableAdvance: new Prisma.Decimal(0),
              lastSaleDate: input.adjustmentDate
            }
          });
          assertOutstandingConsistent(createdSummary);
          nextBalance = createdSummary.currentOutstanding;
        }
      } else {
        const currentOut = existingSummary ? Prisma.Decimal.max(new Prisma.Decimal(0), existingSummary.currentOutstanding) : new Prisma.Decimal(0);
        const appliedToOutstanding = Prisma.Decimal.min(input.amount, currentOut);
        const advanceCreated = input.amount.sub(appliedToOutstanding);

        if (existingSummary) {
          await tx.customerAccountSummary.update({
            where: { id: existingSummary.id },
            data: {
              totalReceived: { increment: input.amount },
              currentOutstanding: { decrement: appliedToOutstanding },
              availableAdvance: { increment: advanceCreated },
              lastPaymentDate: input.adjustmentDate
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
              currentOutstanding: new Prisma.Decimal(0),
              availableAdvance: advanceCreated,
              lastPaymentDate: input.adjustmentDate
            }
          });
          assertOutstandingConsistent(createdSummary);
          nextBalance = createdSummary.currentOutstanding;
        }
      }

      const ledger = await tx.customerLedger.create({
        data: {
          tenantId: input.tenantId,
          customerId: input.customerId,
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

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "CUSTOMER_LEDGER_UPDATED",
          entityType: "customer",
          entityId: input.customerId,
          newValue: { referenceId: ledger.referenceId, referenceType: "ADJUSTMENT", entryType: "ADJUSTMENT", direction: input.direction } as never,
          ipAddress: input.ipAddress
        }
      });
      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "CUSTOMER_SUMMARY_UPDATED",
          entityType: "customer",
          entityId: input.customerId,
          newValue: { referenceType: "ADJUSTMENT", referenceId: ledger.referenceId } as never,
          ipAddress: input.ipAddress
        }
      });

      return { ledger, reused: false };
    });
  }

  createSaleWithSettlement(input: {
    tenantId: string;
    customerId: string;
    createdBy: string;
    saleDate: Date;
    totalAmount: Prisma.Decimal;
    receivedAmount: Prisma.Decimal;
    paymentMethod?: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
    notes?: string;
    idempotencyKey: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const requestHash = `${input.customerId}:${input.totalAmount.toString()}:${input.receivedAmount.toString()}:${input.saleDate.toISOString()}:${input.paymentMethod ?? "CASH"}:${input.notes ?? ""}`;
      const existingKey = await tx.customerSaleIdempotency.findFirst({
        where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey }
      });
      const existingSaleLedger = existingKey
        ? await tx.customerLedger.findFirst({
            where: {
              tenantId: input.tenantId,
              customerId: input.customerId,
              referenceType: "SALE",
              notes: { startsWith: `[sale_idem:${input.idempotencyKey}]` }
            }
          })
        : null;
      if (existingSaleLedger) return { saleLedger: existingSaleLedger, reused: true };

      await tx.customerSaleIdempotency.create({
        data: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          idempotencyKey: input.idempotencyKey,
          requestHash,
          createdBy: input.createdBy
        }
      });

      const existingSummary = await tx.customerAccountSummary.findFirst({ where: { tenantId: input.tenantId, customerId: input.customerId } });

      const summaryAfterSale = existingSummary
        ? await tx.customerAccountSummary.update({ where: { id: existingSummary.id }, data: { totalSales: { increment: input.totalAmount }, currentOutstanding: { increment: input.totalAmount }, lastSaleDate: input.saleDate } })
        : await tx.customerAccountSummary.create({ data: { tenantId: input.tenantId, customerId: input.customerId, totalSales: input.totalAmount, currentOutstanding: input.totalAmount, lastSaleDate: input.saleDate } });
      assertOutstandingConsistent(summaryAfterSale);

      const saleLedger = await tx.customerLedger.create({
        data: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          createdBy: input.createdBy,
          referenceType: "SALE",
          referenceId: null,
          entryType: "SALE",
          debit: input.totalAmount,
          credit: new Prisma.Decimal(0),
          balanceAfter: summaryAfterSale.currentOutstanding,
          notes: input.notes ? `[sale_idem:${input.idempotencyKey}] ${input.notes}` : `[sale_idem:${input.idempotencyKey}]`
        }
      });

      let payment = null;
      if (input.receivedAmount.greaterThan(0)) {
        payment = await tx.customerPayment.create({
          data: {
            tenantId: input.tenantId,
            customerId: input.customerId,
            amount: input.receivedAmount,
            paymentMethod: input.paymentMethod ?? "CASH",
            paymentDate: input.saleDate,
            receivedByUserId: input.createdBy,
            notes: input.notes,
            idempotencyKey: `${input.idempotencyKey}:pay`
          }
        });

        const summaryAfterPayment = await tx.customerAccountSummary.update({
          where: { id: summaryAfterSale.id },
          data: {
            totalReceived: { increment: input.receivedAmount },
            currentOutstanding: { decrement: input.receivedAmount },
            lastPaymentDate: input.saleDate
          }
        });
        assertOutstandingConsistent(summaryAfterPayment);

        await tx.customerLedger.create({
          data: {
            tenantId: input.tenantId,
            customerId: input.customerId,
            createdBy: input.createdBy,
            referenceType: "PAYMENT",
            referenceId: payment.id,
            entryType: "PAYMENT",
            debit: new Prisma.Decimal(0),
            credit: input.receivedAmount,
            balanceAfter: summaryAfterPayment.currentOutstanding,
            notes: input.notes
          }
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "CUSTOMER_LEDGER_UPDATED",
          entityType: "customer",
          entityId: input.customerId,
          newValue: { referenceId: saleLedger.referenceId, referenceType: "SALE", entryType: "SALE" } as never,
          ipAddress: input.ipAddress
        }
      });
      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "CUSTOMER_SUMMARY_UPDATED",
          entityType: "customer",
          entityId: input.customerId,
          newValue: { referenceType: "SALE", referenceId: saleLedger.id } as never,
          ipAddress: input.ipAddress
        }
      });

      return { saleLedger, payment, reused: false };
    });
  }
}
