import { Prisma, ProductionLedgerType, ProductionReferenceType, SalesLedgerType, SalesPaymentStatus, SalesStatus } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { calculateSaleTotals } from "../service/sales-calculation";
import { aggregateSaleItemQuantities, hasProjectedNegativeStock } from "../service/sales-stock";
import { assertOutstandingConsistent } from "../../customer-summary/service/reconciliation";

const asMoney = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(2);
const asQty = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(0);

export class SalesRepository {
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
    plantId?: string;
    customerId?: string;
    salesStatus?: SalesStatus;
    page?: number;
    pageSize?: number;
  }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const where: Prisma.SaleWhereInput = {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : {}),
      ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {}),
      ...(input.customerId ? { customerId: input.customerId } : {}),
      ...(input.salesStatus ? { salesStatus: input.salesStatus } : {}),
      ...(input.invoiceNumber ? { invoiceNumber: { contains: input.invoiceNumber, mode: "insensitive" } } : {}),
      ...(input.salesDateFrom || input.salesDateTo
        ? {
            salesDate: {
              ...(input.salesDateFrom ? { gte: new Date(input.salesDateFrom) } : {}),
              ...(input.salesDateTo ? { lte: new Date(input.salesDateTo) } : {})
            }
          }
        : {}),
      ...(input.search
        ? {
            OR: [
              { invoiceNumber: { contains: input.search, mode: "insensitive" } },
              { customer: { name: { contains: input.search, mode: "insensitive" } } },
              { customer: { mobile: { contains: input.search, mode: "insensitive" } } },
              { customer: { gstin: { contains: input.search, mode: "insensitive" } } }
            ]
          }
        : {})
    };

    const [rows, total] = await prisma.$transaction([
      prisma.sale.findMany({
        where,
        include: { items: true, customer: true, plant: true, dispatches: true },
        orderBy: [{ salesDate: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.sale.count({ where })
    ]);

    return {
      rows,
      total,
      page,
      pageSize
    };
  }

  findById(tenantId: string, id: string) {
    return prisma.sale.findFirst({ where: { tenantId, id }, include: { items: true, customer: true, plant: true, dispatches: true, ledgers: { orderBy: { createdAt: "asc" } } } });
  }

  private paymentStatusFor(total: Prisma.Decimal, paid: Prisma.Decimal): SalesPaymentStatus {
    if (paid.greaterThanOrEqualTo(total)) return SalesPaymentStatus.PAID;
    if (paid.greaterThan(0)) return SalesPaymentStatus.PARTIAL;
    return SalesPaymentStatus.DUE;
  }

  private async nextInvoiceNumber(tx: Prisma.TransactionClient, tenantId: string, salesDate: Date) {
    const year = salesDate.getUTCFullYear();
    const prefix = `INV-${year}-`;
    const count = await tx.sale.count({ where: { tenantId, invoiceNumber: { startsWith: prefix } } });
    return `${prefix}${String(count + 1).padStart(4, "0")}`;
  }

  async create(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    customerId: string;
    salesDate: Date;
    deliveryDate?: Date;
    notes?: string;
    idempotencyKey: string;
    initialStatus: SalesStatus;
    invoiceType: "GST" | "NON_GST";
    receivedAmount: number;
    items: Array<{ brickSizeId: string; quantity: number; rate: number }>;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.sale.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey }, include: { items: true } });
      if (existing) return { sale: existing, reused: true };

      const subtotalBase = input.items.reduce((sum, row) => sum + row.quantity * row.rate, 0);
      const { subtotal, gstAmount, totalAmount, paidAmount, dueAmount } = calculateSaleTotals({
        quantity: 1,
        rate: subtotalBase,
        invoiceType: input.invoiceType,
        receivedAmount: input.receivedAmount
      });

      const sale = await tx.sale.create({
        data: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          customerId: input.customerId,
          salesStatus: input.initialStatus === SalesStatus.CONFIRMED ? SalesStatus.DRAFT : input.initialStatus,
          paymentStatus: this.paymentStatusFor(totalAmount, paidAmount),
          invoiceType: input.invoiceType,
          salesDate: input.salesDate,
          deliveryDate: input.deliveryDate,
          subtotalAmount: subtotal,
          gstAmount,
          totalAmount,
          paidAmount,
          dueAmount,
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
        include: { items: true }
      });

      await tx.salesLedger.create({
        data: {
          tenantId: input.tenantId,
          saleId: sale.id,
          ledgerType: SalesLedgerType.SALE_CREATED,
          referenceType: "SALE",
          referenceId: sale.id,
          createdBy: input.userId,
          notes: "Sale created"
        }
      });

      if (input.initialStatus === SalesStatus.CONFIRMED) {
        await this.confirmSaleTx(tx, {
          saleId: sale.id,
          tenantId: input.tenantId,
          userId: input.userId,
          idempotencyKey: `${input.idempotencyKey}:confirm`,
          ipAddress: input.ipAddress
        });
      }

      await tx.auditLog.create({
        data: { tenantId: input.tenantId, userId: input.userId, action: "SALE_CREATED", entityType: "sale", entityId: sale.id, newValue: sale as never, ipAddress: input.ipAddress }
      });

      return { sale, reused: false };
    });
  }

  async confirm(tenantId: string, saleId: string, userId: string, ipAddress?: string) {
    return prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findFirst({ where: { tenantId, id: saleId }, include: { items: true } });
      if (!sale) return null;
      if (sale.salesStatus !== SalesStatus.DRAFT) return { sale, reused: true };
      await this.confirmSaleTx(tx, {
        tenantId,
        saleId,
        userId,
        idempotencyKey: `${sale.idempotencyKey ?? sale.id}:confirm`,
        ipAddress
      });
      const updated = await tx.sale.findFirstOrThrow({ where: { tenantId, id: saleId }, include: { items: true, dispatches: true } });
      return { sale: updated, reused: false };
    });
  }

  private async confirmSaleTx(
    tx: Prisma.TransactionClient,
    input: { tenantId: string; saleId: string; userId: string; idempotencyKey: string; ipAddress?: string }
  ) {
    const preSale = await tx.sale.findFirstOrThrow({ where: { tenantId: input.tenantId, id: input.saleId } });
    if (preSale.salesStatus !== SalesStatus.DRAFT) return;

    const claim = await tx.sale.updateMany({
      where: {
        tenantId: input.tenantId,
        id: input.saleId,
        salesStatus: SalesStatus.DRAFT
      },
      data: {
        salesStatus: SalesStatus.CONFIRMED
      }
    });
    if (claim.count !== 1) {
      throw new Error("Stale status update: sale status changed before confirm");
    }

    const sale = await tx.sale.findFirstOrThrow({ where: { tenantId: input.tenantId, id: input.saleId }, include: { items: true } });

    const aggregate = aggregateSaleItemQuantities(sale.items);

    for (const [brickSizeId, quantity] of aggregate.entries()) {
      const dec = await tx.finishedGoodsStock.updateMany({
        where: { tenantId: input.tenantId, plantId: sale.plantId, brickSizeId, availableQuantity: { gte: quantity } },
        data: { availableQuantity: { decrement: quantity } }
      });
      if (dec.count !== 1) throw new Error(`Insufficient finished stock for brick ${brickSizeId}`);
      const stock = await tx.finishedGoodsStock.findUniqueOrThrow({ where: { tenantId_plantId_brickSizeId: { tenantId: input.tenantId, plantId: sale.plantId, brickSizeId } } });
      if (hasProjectedNegativeStock(stock.availableQuantity, 0)) {
        throw new Error(`Finished stock invariant violation for brick ${brickSizeId}`);
      }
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
          notes: `Sale confirmed ${sale.id}`,
          createdBy: input.userId
        }
      });
    }

    const summary = await tx.customerAccountSummary.findFirst({ where: { tenantId: input.tenantId, customerId: sale.customerId } });
    const summaryAfterSale = summary
      ? await tx.customerAccountSummary.update({ where: { id: summary.id }, data: { totalSales: { increment: sale.totalAmount }, currentOutstanding: { increment: sale.totalAmount }, lastSaleDate: sale.salesDate } })
      : await tx.customerAccountSummary.create({ data: { tenantId: input.tenantId, customerId: sale.customerId, totalSales: sale.totalAmount, currentOutstanding: sale.totalAmount, lastSaleDate: sale.salesDate } });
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

    if (sale.paidAmount.greaterThan(0)) {
      const payment = await tx.customerPayment.create({
        data: {
          tenantId: input.tenantId,
          customerId: sale.customerId,
          paymentMethod: "CASH",
          amount: sale.paidAmount,
          paymentDate: sale.salesDate,
          receivedByUserId: input.userId,
          notes: `Settlement for sale ${sale.id}`,
          idempotencyKey: `${sale.idempotencyKey ?? sale.id}:sale-pay`
        }
      });

      const updatedSummary = await tx.customerAccountSummary.update({
        where: { id: summaryAfterSale.id },
        data: { totalReceived: { increment: sale.paidAmount }, currentOutstanding: { decrement: sale.paidAmount }, lastPaymentDate: sale.salesDate }
      });
      assertOutstandingConsistent(updatedSummary);

      await tx.customerLedger.create({
        data: {
          tenantId: input.tenantId,
          customerId: sale.customerId,
          createdBy: input.userId,
          referenceType: "PAYMENT",
          referenceId: payment.id,
          entryType: "PAYMENT",
          debit: new Prisma.Decimal(0),
          credit: sale.paidAmount,
          balanceAfter: updatedSummary.currentOutstanding,
          notes: `Settlement for sale ${sale.id}`
        }
      });
    }

    const invoiceNumber = sale.invoiceNumber ?? (await this.nextInvoiceNumber(tx, input.tenantId, sale.salesDate));
    await tx.sale.update({ where: { id: sale.id }, data: { invoiceNumber } });

    await tx.salesLedger.createMany({
      data: [
        { tenantId: input.tenantId, saleId: sale.id, ledgerType: SalesLedgerType.STOCK_DEDUCTED, referenceType: "SALE", referenceId: sale.id, createdBy: input.userId, notes: "Stock deducted" },
        { tenantId: input.tenantId, saleId: sale.id, ledgerType: SalesLedgerType.INVOICE_GENERATED, referenceType: "SALE", referenceId: sale.id, createdBy: input.userId, notes: invoiceNumber }
      ]
    });

    await tx.auditLog.create({
      data: {
        tenantId: input.tenantId,
        userId: input.userId,
        action: "SALE_CONFIRMED",
        entityType: "sale",
        entityId: sale.id,
        newValue: { invoiceNumber, transitionSource: input.idempotencyKey } as never,
        ipAddress: input.ipAddress
      }
    });
  }

  async updateStatus(input: {
    tenantId: string;
    saleId: string;
    nextStatus: SalesStatus;
    userId: string;
    idempotencyKey: string;
    expectedStatusVersion?: number;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findFirst({ where: { tenantId: input.tenantId, id: input.saleId }, include: { dispatches: true } });
      if (!sale) return null;

      const replay = await tx.salesLedger.findFirst({
        where: { tenantId: input.tenantId, saleId: sale.id, ledgerType: SalesLedgerType.STATUS_CHANGED, notes: `idem:${input.idempotencyKey}` }
      });
      if (replay) {
        return tx.sale.findFirst({ where: { tenantId: input.tenantId, id: sale.id }, include: { items: true, dispatches: true } });
      }

      const allowed: Record<SalesStatus, SalesStatus[]> = {
        DRAFT: [SalesStatus.CONFIRMED, SalesStatus.CANCELLED],
        CONFIRMED: [SalesStatus.DISPATCHED, SalesStatus.CANCELLED],
        DISPATCHED: [SalesStatus.DELIVERED],
        DELIVERED: [SalesStatus.COMPLETED],
        COMPLETED: [],
        CANCELLED: []
      };

      if (!allowed[sale.salesStatus].includes(input.nextStatus)) {
        throw new Error(`Invalid status transition ${sale.salesStatus} -> ${input.nextStatus}`);
      }

      if (sale.salesStatus === SalesStatus.DRAFT && input.nextStatus === SalesStatus.CONFIRMED) {
        await this.confirmSaleTx(tx, {
          tenantId: input.tenantId,
          saleId: input.saleId,
          userId: input.userId,
          idempotencyKey: input.idempotencyKey,
          ipAddress: input.ipAddress
        });
      } else {
        const updated = await tx.sale.updateMany({
          where: {
            id: sale.id,
            tenantId: input.tenantId,
            salesStatus: sale.salesStatus
          },
          data: { salesStatus: input.nextStatus }
        });
        if (updated.count !== 1) {
          throw new Error("Stale status update: sale status changed before transition");
        }
      }

      await tx.salesLedger.create({
        data: {
          tenantId: input.tenantId,
          saleId: sale.id,
          ledgerType: SalesLedgerType.STATUS_CHANGED,
          referenceType: "SALE",
          referenceId: sale.id,
          createdBy: input.userId,
          notes: `idem:${input.idempotencyKey}`
        }
      });
      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "SALE_STATUS_CHANGED",
          entityType: "sale",
          entityId: sale.id,
          oldValue: { status: sale.salesStatus } as never,
          newValue: {
            status: input.nextStatus,
            transitionSource: "sales.patch.status",
            idempotencyKey: input.idempotencyKey
          } as never,
          ipAddress: input.ipAddress
        }
      });

      return tx.sale.findFirst({ where: { tenantId: input.tenantId, id: sale.id }, include: { items: true, dispatches: true } });
    });
  }
}
