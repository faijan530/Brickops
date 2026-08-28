import { Prisma, ProductionLedgerType, ProductionReferenceType, SalesLedgerType, SalesPaymentStatus, SalesStatus, CustomerPaymentMethod, CustomerPaymentStatus, CustomerLedgerEntryType, PaymentPurpose } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { calculateSaleTotals } from "../service/sales-calculation";
import { aggregateSaleItemQuantities, hasProjectedNegativeStock } from "../service/sales-stock";
import { assertOutstandingConsistent } from "../../customer-summary/service/reconciliation";
import { randomUUID } from "node:crypto";
import { CustomerPaymentRepository } from "../../customer-payment/repository/customer-payment.repository";
import { AppError } from "../../../core/exceptions/app-error";

const asMoney = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(2);
const asQty = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(0);

export class SalesRepository {
  private readonly customerPaymentRepo = new CustomerPaymentRepository();
  private buildListWhere(input: {
    tenantId: string;
    plantIds?: string[];
    search?: string;
    invoiceNumber?: string;
    salesDateFrom?: string;
    salesDateTo?: string;
    paymentStatus?: "DUE" | "PAID";
    plantId?: string;
    customerId?: string;
    salesStatus?: SalesStatus;
  }): Prisma.SaleWhereInput {
    return {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : {}),
      ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {}),
      ...(input.customerId ? { customerId: input.customerId } : {}),
      ...(input.salesStatus ? { salesStatus: input.salesStatus } : { salesStatus: SalesStatus.COMPLETED }),
      ...(input.invoiceNumber ? { invoiceNumber: { contains: input.invoiceNumber, mode: "insensitive" } } : {}),
      ...(input.salesDateFrom || input.salesDateTo
        ? {
            salesDate: {
              ...(input.salesDateFrom ? { gte: new Date(input.salesDateFrom) } : {}),
              ...(input.salesDateTo ? { lte: new Date(input.salesDateTo) } : {})
            }
          }
        : {}),
      ...(input.paymentStatus === "DUE" ? { dueAmount: { gt: new Prisma.Decimal(0) } } : {}),
      ...(input.paymentStatus === "PAID" ? { dueAmount: { lte: new Prisma.Decimal(0) } } : {}),
      ...(input.search
        ? {
            OR: [
              { customer: { name: { contains: input.search, mode: "insensitive" } } },
              { customer: { mobile: { contains: input.search, mode: "insensitive" } } },
              { customer: { gstin: { contains: input.search, mode: "insensitive" } } }
            ]
          }
        : {})
    };
  }

  private buildListOrderBy(paymentStatus?: "DUE" | "PAID"): Prisma.SaleOrderByWithRelationInput[] {
    if (paymentStatus === "DUE") {
      return [{ dueAmount: "desc" }, { salesDate: "desc" }, { createdAt: "desc" }, { id: "desc" }];
    }
    return [{ salesDate: "desc" }, { createdAt: "desc" }, { id: "desc" }];
  }

  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  findCustomer(tenantId: string, customerId: string) {
    return prisma.customer.findFirst({ where: { tenantId, id: customerId, status: "ACTIVE", deletedAt: null } });
  }

  findPlant(tenantId: string, plantId: string) {
    return prisma.plant.findFirst({ where: { tenantId, id: plantId, status: "ACTIVE", deletedAt: null } });
  }

  findActiveBricks(tenantId: string, brickSizeIds: string[]) {
    return prisma.brickSize.findMany({ where: { tenantId, id: { in: brickSizeIds }, status: "ACTIVE", deletedAt: null }, select: { id: true } });
  }

  async list(input: {
    tenantId: string;
    plantIds?: string[];
    search?: string;
    invoiceNumber?: string;
    salesDateFrom?: string;
    salesDateTo?: string;
    paymentStatus?: "DUE" | "PAID";
    plantId?: string;
    customerId?: string;
    salesStatus?: SalesStatus;
    page?: number;
    pageSize?: number;
  }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const where = this.buildListWhere(input);
    const orderBy = this.buildListOrderBy(input.paymentStatus);

    const [rows, total, summary] = await prisma.$transaction([
      prisma.sale.findMany({
        where,
        include: { items: { include: { brickSize: { select: { name: true } } } }, customer: true, plant: true },
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.sale.count({ where }),
      prisma.sale.aggregate({
        where,
        _count: { _all: true },
        _sum: { totalAmount: true, paidAmount: true, dueAmount: true }
      })
    ]);

    const rowsWithReceived = rows.map((sale) => ({
      ...sale,
      receivedAmount: sale.totalAmount.sub(sale.dueAmount),
      cashReceivedAmount: sale.paidAmount,
      advanceUsedAmount: sale.totalAmount.sub(sale.dueAmount).sub(sale.paidAmount)
    }));

    const idempotencyKeys = rows.map(r => `${r.idempotencyKey ?? r.id}:sale-pay`).filter(Boolean);
    const payments = idempotencyKeys.length > 0
      ? await prisma.customerPayment.findMany({
          where: { tenantId: input.tenantId, idempotencyKey: { in: idempotencyKeys } },
          include: { cashier: { include: { user: { select: { fullName: true } } } } }
        })
      : [];

    const rowsWithCashier = rowsWithReceived.map(sale => {
      const payment = payments.find(p => p.idempotencyKey === `${sale.idempotencyKey ?? sale.id}:sale-pay`);
      return {
        ...sale,
        cashier: payment?.cashier ? { id: payment.cashier.id, name: payment.cashier.user.fullName, user: payment.cashier.user } : null
      };
    });

    const totalReceived = (summary._sum.totalAmount ?? new Prisma.Decimal(0)).sub(summary._sum.dueAmount ?? new Prisma.Decimal(0));

    return {
      rows: rowsWithCashier,
      total,
      page,
      pageSize,
      summary: {
        salesRecords: summary._count._all,
        totalBilling: summary._sum.totalAmount ?? new Prisma.Decimal(0),
        totalReceived,
        totalDue: summary._sum.dueAmount ?? new Prisma.Decimal(0)
      }
    };
  }

  async listForPdf(input: {
    tenantId: string;
    plantIds?: string[];
    search?: string;
    invoiceNumber?: string;
    salesDateFrom?: string;
    salesDateTo?: string;
    paymentStatus?: "DUE" | "PAID";
    plantId?: string;
    customerId?: string;
    salesStatus?: SalesStatus;
  }) {
    const where = this.buildListWhere(input);
    const orderBy = this.buildListOrderBy(input.paymentStatus);
    const [rows, summary] = await prisma.$transaction([
      prisma.sale.findMany({
        where,
        include: { items: { include: { brickSize: { select: { name: true } } } }, customer: true, plant: true },
        orderBy
      }),
      prisma.sale.aggregate({
        where,
        _count: { _all: true },
        _sum: { totalAmount: true, paidAmount: true, dueAmount: true }
      })
    ]);

    const rowsWithReceived = rows.map((sale) => ({
      ...sale,
      receivedAmount: sale.totalAmount.sub(sale.dueAmount),
      cashReceivedAmount: sale.paidAmount,
      advanceUsedAmount: sale.totalAmount.sub(sale.dueAmount).sub(sale.paidAmount)
    }));
    const totalReceived = (summary._sum.totalAmount ?? new Prisma.Decimal(0)).sub(summary._sum.dueAmount ?? new Prisma.Decimal(0));

    return {
      rows: rowsWithReceived,
      summary: {
        salesRecords: summary._count._all,
        totalBilling: summary._sum.totalAmount ?? new Prisma.Decimal(0),
        totalReceived,
        totalDue: summary._sum.dueAmount ?? new Prisma.Decimal(0)
      }
    };
  }

  async findById(tenantId: string, id: string) {
    const sale = await prisma.sale.findFirst({
      where: { tenantId, id },
      include: {
        items: { include: { brickSize: { select: { name: true } } } },
        customer: true,
        plant: true,
        ledgers: { orderBy: { createdAt: "asc" } }
      }
    });
    if (!sale) return null;

    const payment = await prisma.customerPayment.findFirst({
      where: { tenantId, idempotencyKey: `${sale.idempotencyKey ?? sale.id}:sale-pay` },
      include: { cashier: { include: { user: { select: { fullName: true } } } } }
    });

    return {
      ...sale,
      receivedAmount: sale.totalAmount.sub(sale.dueAmount),
      cashReceivedAmount: sale.paidAmount,
      advanceUsedAmount: sale.totalAmount.sub(sale.dueAmount).sub(sale.paidAmount),
      cashier: payment?.cashier ? { id: payment.cashier.id, name: payment.cashier.user.fullName, user: payment.cashier.user } : null
    };
  }

  private paymentStatusFor(total: Prisma.Decimal, paid: Prisma.Decimal): SalesPaymentStatus {
    if (paid.greaterThanOrEqualTo(total)) return SalesPaymentStatus.PAID;
    if (paid.greaterThan(0)) return SalesPaymentStatus.PARTIAL;
    return SalesPaymentStatus.DUE;
  }

  private async nextInvoiceNumber(tx: Prisma.TransactionClient, tenantId: string, salesDate: Date) {
    const year = salesDate.getUTCFullYear();
    await tx.$executeRaw`
      INSERT INTO "InvoiceCounter" ("id", "tenantId", "invoiceYear", "lastSequence", "createdAt", "updatedAt")
      VALUES (${randomUUID()}::uuid, ${tenantId}::uuid, ${year}, 0, NOW(), NOW())
      ON CONFLICT ("tenantId", "invoiceYear") DO NOTHING
    `;
    const rows = await tx.$queryRaw<Array<{ lastSequence: number }>>`
      UPDATE "InvoiceCounter"
      SET "lastSequence" = "lastSequence" + 1,
          "updatedAt" = NOW()
      WHERE "tenantId" = ${tenantId}::uuid
        AND "invoiceYear" = ${year}
      RETURNING "lastSequence"
    `;
    const sequence = rows[0]?.lastSequence;
    if (!sequence) throw new Error("Failed to allocate invoice sequence");
    return `INV-${year}-${String(sequence).padStart(6, "0")}`;
  }

  async create(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    customerId: string;
    salesDate: Date;
    notes?: string;
    transportNotes?: string;
    idempotencyKey: string;
    invoiceType: "GST" | "NON_GST";
    receivedAmount: number;
    transportCharge: number;
    items: Array<{ brickSizeId: string; quantity: number; rate: number }>;
    ipAddress?: string;
    paymentMethod?: CustomerPaymentMethod;
    cashierId?: string;
    useAdvance?: boolean;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.sale.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey }, include: { items: true } });
      if (existing) return { sale: existing, reused: true };

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`sales-customer:${input.tenantId}:${input.customerId}`}, 0))`;
      const existingAfterLock = await tx.sale.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey }, include: { items: true } });
      if (existingAfterLock) return { sale: existingAfterLock, reused: true };

      const subtotalBase = input.items.reduce((sum, row) => sum + row.quantity * row.rate, 0);
      const { subtotal, transportCharge, taxableAmount, gstAmount, totalAmount, paidAmount } = calculateSaleTotals({
        quantity: 1,
        rate: subtotalBase,
        transportCharge: input.transportCharge,
        invoiceType: input.invoiceType,
        receivedAmount: input.receivedAmount
      });

      let summaryBefore = await tx.customerAccountSummary.findFirst({ where: { tenantId: input.tenantId, customerId: input.customerId } });
      if (summaryBefore) {
        await tx.$executeRaw`SELECT id FROM "CustomerAccountSummary" WHERE id = ${summaryBefore.id}::uuid FOR UPDATE`;
        const lockedSummary = await tx.customerAccountSummary.findUnique({ where: { id: summaryBefore.id } });
        if (lockedSummary) summaryBefore = lockedSummary;
      }
      const availableAdvance = summaryBefore?.availableAdvance ?? new Prisma.Decimal(0);

      let advanceToApply = new Prisma.Decimal(0);
      if (input.useAdvance !== false && availableAdvance.gt(0)) {
        const maxEligible = totalAmount.sub(paidAmount);
        if (maxEligible.gt(0)) {
          advanceToApply = Prisma.Decimal.min(maxEligible, availableAdvance);
        }
      }

      // The immediate cash receipt is applied exactly once by CustomerPaymentRepository below.
      // Seed the sale with only advance settlement reflected; the payment allocator then updates
      // paidAmount/dueAmount/paymentStatus atomically for the received cash amount.
      const dueAmount = totalAmount.sub(advanceToApply);
      const paymentStatus = dueAmount.lte(0) ? SalesPaymentStatus.PAID : (advanceToApply.gt(0) ? SalesPaymentStatus.PARTIAL : SalesPaymentStatus.DUE);

      const invoiceNumber = await this.nextInvoiceNumber(tx, input.tenantId, input.salesDate);
      const sale = await tx.sale.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          customerId: input.customerId,
          salesStatus: SalesStatus.COMPLETED,
          paymentStatus,
          invoiceType: input.invoiceType,
          invoiceNumber,
          salesDate: input.salesDate,
          subtotalAmount: subtotal,
          transportCharge,
          taxableAmount,
          gstAmount,
          totalAmount,
          paidAmount: new Prisma.Decimal(0),
          dueAmount,
          advanceApplied: advanceToApply,
          transportNotes: input.transportNotes,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey,
          createdBy: input.userId,
          items: {
            create: input.items.map((row) => ({
              tenantId: input.tenantId,
              brickSizeId: row.brickSizeId,
              quantity: asQty(row.quantity),
              rate: asMoney(row.rate),
              amount: asMoney(row.quantity * row.rate)
            }))
          }
        },
        include: { customer: true, items: { include: { brickSize: true } } }
      });

      const aggregate = aggregateSaleItemQuantities(sale.items);
      for (const [brickSizeId, quantity] of aggregate.entries()) {
        const dec = await tx.finishedGoodsStock.updateMany({
          where: { tenantId: input.tenantId, plantId: sale.plantId, brickSizeId, availableQuantity: { gte: quantity } },
          data: { availableQuantity: { decrement: quantity } }
        });
        if (dec.count !== 1) throw new Error(`Insufficient finished stock for brick ${brickSizeId}`);
        const stock = await tx.finishedGoodsStock.findUniqueOrThrow({ where: { tenantId_plantId_brickSizeId: { tenantId: input.tenantId, plantId: sale.plantId, brickSizeId } } });
        if (hasProjectedNegativeStock(stock.availableQuantity, 0)) throw new Error(`Finished stock invariant violation for brick ${brickSizeId}`);

        await tx.productionLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: sale.plantId,
            brickSizeId,
            ledgerType: ProductionLedgerType.SALE_OUT,
            referenceType: ProductionReferenceType.SALE,
            referenceId: sale.id,
            quantity,
            balanceAfter: stock.availableQuantity,
            notes: `Sale completed ${sale.id}`,
            createdBy: input.userId
          }
        });
      }

      const netOutstandingDelta = totalAmount.sub(advanceToApply);
      const summaryAfterSale = summaryBefore
        ? await tx.customerAccountSummary.update({
            where: { id: summaryBefore.id },
            data: {
              totalSales: { increment: totalAmount },
              currentOutstanding: { increment: netOutstandingDelta },
              availableAdvance: { decrement: advanceToApply },
              lastSaleDate: sale.salesDate
            }
          })
        : await tx.customerAccountSummary.create({
            data: {
              tenantId: input.tenantId,
              customerId: sale.customerId,
              totalSales: totalAmount,
              totalReceived: new Prisma.Decimal(0),
              currentOutstanding: netOutstandingDelta,
              availableAdvance: new Prisma.Decimal(0),
              lastSaleDate: sale.salesDate
            }
          });
      assertOutstandingConsistent(summaryAfterSale);

      await tx.customerLedger.create({
        data: {
          tenantId: input.tenantId,
          customerId: sale.customerId,
          createdBy: input.userId,
          referenceType: "SALE",
          referenceId: sale.id,
          entryType: "SALE",
          debit: sale.totalAmount,
          credit: new Prisma.Decimal(0),
          balanceAfter: summaryAfterSale.currentOutstanding,
          notes: sale.notes
        }
      });

      if (advanceToApply.gt(0)) {
        const settlement = await tx.advanceSettlement.create({
          data: {
            tenantId: input.tenantId,
            settlementType: "CUSTOMER_SALE",
            customerId: input.customerId,
            saleId: sale.id,
            amount: advanceToApply,
            transactionDate: input.salesDate,
            status: "ACTIVE",
            createdBy: input.userId,
            idempotencyKey: `${input.idempotencyKey ?? sale.id}:advance`
          }
        });

        await tx.customerLedger.create({
          data: {
            tenantId: input.tenantId,
            customerId: input.customerId,
            createdBy: input.userId,
            referenceId: settlement.id,
            referenceType: "ADVANCE_SETTLEMENT",
            entryType: CustomerLedgerEntryType.ADVANCE_APPLIED,
            debit: new Prisma.Decimal(0),
            credit: advanceToApply,
            balanceAfter: summaryAfterSale.currentOutstanding,
            notes: `Customer advance applied to sale: ₹${advanceToApply.toString()}`
          }
        });
      }

      if (paidAmount.greaterThan(0)) {
        await this.customerPaymentRepo.createPaymentWithLedgerAndSummaryTx(tx, {
          tenantId: input.tenantId,
          customerId: sale.customerId,
          amount: paidAmount,
          paymentMethod: input.paymentMethod ?? "CASH",
          paymentDate: sale.salesDate,
          receivedByUserId: input.userId,
          notes: `Settlement for sale ${sale.id}`,
          idempotencyKey: `${input.idempotencyKey ?? sale.id}:sale-pay`,
          cashierId: input.cashierId,
          preferredSaleId: sale.id,
          purpose: PaymentPurpose.AUTO
        });
      }

      const finalSale = await tx.sale.findUniqueOrThrow({
        where: { id: sale.id },
        include: { customer: true, items: { include: { brickSize: true } } }
      });

      await tx.salesLedger.createMany({
        data: [
          { tenantId: input.tenantId, saleId: sale.id, ledgerType: SalesLedgerType.SALE_CREATED, referenceType: "SALE", referenceId: sale.id, createdBy: input.userId, notes: `Sale created total ${sale.totalAmount.toString()}` },
          { tenantId: input.tenantId, saleId: sale.id, ledgerType: SalesLedgerType.STOCK_DEDUCTED, referenceType: "SALE", referenceId: sale.id, createdBy: input.userId, notes: "Stock deducted" },
          { tenantId: input.tenantId, saleId: sale.id, ledgerType: SalesLedgerType.INVOICE_GENERATED, referenceType: "SALE", referenceId: sale.id, createdBy: input.userId, notes: `${invoiceNumber} total ${sale.totalAmount.toString()}` }
        ]
      });

      await tx.invoiceSnapshot.create({
        data: {
          tenantId: input.tenantId,
          saleId: sale.id,
          plantId: sale.plantId,
          customerName: sale.customer.name,
          customerGstin: sale.customer.gstin,
          customerAddress: sale.customer.address,
          customerMobile: sale.customer.mobile,
          invoiceType: sale.invoiceType,
          invoiceNumber: invoiceNumber,
          salesDate: sale.salesDate,
          subtotalAmount: sale.subtotalAmount,
          transportCharge,
          taxableAmount,
          gstAmount,
          totalAmount,
          paidAmount: finalSale.paidAmount,
          dueAmount: finalSale.dueAmount,
          transportNotes: sale.transportNotes,
          items: {
            create: sale.items.map((row) => ({
              tenantId: input.tenantId,
              brickSizeId: row.brickSizeId,
              itemName: row.brickSize.name,
              quantity: row.quantity,
              rate: row.rate,
              amount: row.amount,
              gstAmount: new Prisma.Decimal(0)
            }))
          }
        }
      });

      await tx.auditLog.createMany({
        data: [
          { tenantId: input.tenantId, userId: input.userId, action: "SALE_CREATED", entityType: "sale", entityId: sale.id, newValue: finalSale as never, ipAddress: input.ipAddress },
          { tenantId: input.tenantId, userId: input.userId, action: "STOCK_DEDUCTED", entityType: "sale", entityId: sale.id, newValue: { saleId: sale.id } as never, ipAddress: input.ipAddress },
          { tenantId: input.tenantId, userId: input.userId, action: "INVOICE_GENERATED", entityType: "sale", entityId: sale.id, newValue: { invoiceNumber } as never, ipAddress: input.ipAddress }
        ]
      });

      return { sale: finalSale, reused: false };
    }, { maxWait: 10000, timeout: 25000 });
  }

  async cancel(input: { tenantId: string; saleId: string; userId: string; idempotencyKey: string; ipAddress?: string }) {
    return prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findFirst({ where: { tenantId: input.tenantId, id: input.saleId }, include: { items: true } });
      if (!sale) return null;

      // Safety check: Reject cancellation if there are active payments allocated to this sale
      const activeAllocationsCount = await tx.customerPaymentAllocation.count({
        where: {
          tenantId: input.tenantId,
          saleId: sale.id,
          payment: {
            status: CustomerPaymentStatus.ACTIVE
          }
        }
      });
      if (activeAllocationsCount > 0) {
        throw new AppError("This transaction has an active payment. Reverse the payment before changing financial details.", 400, "SALE_HAS_ACTIVE_PAYMENT");
      }

      const activeAdvanceSettlementCount = await tx.advanceSettlement.count({
        where: { tenantId: input.tenantId, saleId: sale.id, status: "ACTIVE" }
      });
      if (activeAdvanceSettlementCount > 0) {
        throw new AppError("This sale has active advance settlements. Reverse the advance settlements before cancelling the sale.", 400, "SALE_HAS_ACTIVE_ADVANCE_SETTLEMENT");
      }

      const replay = await tx.salesLedger.findFirst({
        where: { tenantId: input.tenantId, saleId: sale.id, ledgerType: SalesLedgerType.SALE_CANCELLED, notes: `cancel-idem:${input.idempotencyKey}` }
      });
      if (replay) {
        return tx.sale.findFirst({ where: { tenantId: input.tenantId, id: sale.id }, include: { items: true, customer: true, plant: true, ledgers: { orderBy: { createdAt: "asc" } } } });
      }

      if (sale.salesStatus !== SalesStatus.COMPLETED) throw new Error(`Invalid status transition ${sale.salesStatus} -> ${SalesStatus.CANCELLED}`);

      const updated = await tx.sale.updateMany({ where: { tenantId: input.tenantId, id: sale.id, salesStatus: SalesStatus.COMPLETED }, data: { salesStatus: SalesStatus.CANCELLED } });
      if (updated.count !== 1) throw new Error("Stale status update: sale status changed before transition");

      const aggregate = aggregateSaleItemQuantities(sale.items);
      for (const [brickSizeId, quantity] of aggregate.entries()) {
        await tx.finishedGoodsStock.updateMany({ where: { tenantId: input.tenantId, plantId: sale.plantId, brickSizeId }, data: { availableQuantity: { increment: quantity } } });
        const stock = await tx.finishedGoodsStock.findUniqueOrThrow({ where: { tenantId_plantId_brickSizeId: { tenantId: input.tenantId, plantId: sale.plantId, brickSizeId } } });
        await tx.productionLedger.create({
          data: {
            tenantId: input.tenantId,
            plantId: sale.plantId,
            brickSizeId,
            ledgerType: ProductionLedgerType.ADJUSTMENT,
            referenceType: ProductionReferenceType.SALE,
            referenceId: sale.id,
            quantity,
            balanceAfter: stock.availableQuantity,
            notes: `Sale cancelled stock reversal ${sale.id}`,
            createdBy: input.userId
          }
        });
      }

      const summary = await tx.customerAccountSummary.findFirstOrThrow({ where: { tenantId: input.tenantId, customerId: sale.customerId } });
      const summaryAfter = await tx.customerAccountSummary.update({
        where: { id: summary.id },
        data: {
          totalSales: { decrement: sale.totalAmount },
          totalReceived: { decrement: sale.paidAmount },
          currentOutstanding: { decrement: sale.dueAmount }
        }
      });
      assertOutstandingConsistent(summaryAfter);

      await tx.customerLedger.createMany({
        data: [
          {
            tenantId: input.tenantId,
            customerId: sale.customerId,
            createdBy: input.userId,
            referenceType: "ADJUSTMENT",
            referenceId: sale.id,
            entryType: "ADJUSTMENT",
            debit: new Prisma.Decimal(0),
            credit: sale.totalAmount,
            balanceAfter: summaryAfter.currentOutstanding,
            notes: `Sale cancellation reversal ${sale.id}`
          },
          {
            tenantId: input.tenantId,
            customerId: sale.customerId,
            createdBy: input.userId,
            referenceType: "ADJUSTMENT",
            referenceId: sale.id,
            entryType: "ADJUSTMENT",
            debit: sale.paidAmount,
            credit: new Prisma.Decimal(0),
            balanceAfter: summaryAfter.currentOutstanding,
            notes: `Reverse received payment on cancellation ${sale.id}`
          }
        ]
      });

      await tx.salesLedger.create({
        data: {
          tenantId: input.tenantId,
          saleId: sale.id,
          ledgerType: SalesLedgerType.SALE_CANCELLED,
          referenceType: "SALE",
          referenceId: sale.id,
          createdBy: input.userId,
          notes: `cancel-idem:${input.idempotencyKey}`
        }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "SALE_CANCELLED",
          entityType: "sale",
          entityId: sale.id,
          oldValue: { status: SalesStatus.COMPLETED } as never,
          newValue: { status: SalesStatus.CANCELLED, idempotencyKey: input.idempotencyKey } as never,
          ipAddress: input.ipAddress
        }
      });

      return tx.sale.findFirst({ where: { tenantId: input.tenantId, id: sale.id }, include: { items: true, customer: true, plant: true, ledgers: { orderBy: { createdAt: "asc" } } } });
    });
  }
}
