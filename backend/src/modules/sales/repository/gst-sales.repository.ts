import {
  CustomerLedgerEntryType,
  CustomerPaymentMethod,
  PaymentPurpose,
  Prisma,
  ProductionLedgerType,
  ProductionReferenceType,
  SalesLedgerType,
  SalesPaymentStatus,
  SalesStatus
} from "@prisma/client";
import { randomUUID } from "node:crypto";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { CustomerPaymentRepository } from "../../customer-payment/repository/customer-payment.repository";
import { assertOutstandingConsistent } from "../../customer-summary/service/reconciliation";
import { SalesRepository } from "./sales.repository";
import { aggregateSaleItemQuantities, hasProjectedNegativeStock } from "../service/sales-stock";
import { GstTaxService, PricingTaxMode } from "../service/gst-tax.service";

const asMoney = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
const asQty = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);

/**
 * GST-aware finished-goods repository.
 *
 * The legacy SalesRepository is intentionally left intact for safe rollback and
 * historical behaviour. This class overrides only the atomic create path and
 * inherits reads/cancellation/reporting from the proven repository.
 */
export class GstSalesRepository extends SalesRepository {
  private readonly gstTaxService = new GstTaxService();
  private readonly gstCustomerPaymentRepo = new CustomerPaymentRepository();

  private async nextGstInvoiceNumber(tx: Prisma.TransactionClient, tenantId: string, salesDate: Date) {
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

  override async create(input: {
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
    pricingTaxMode?: PricingTaxMode;
    items: Array<{ brickSizeId: string; quantity: number; rate: number }>;
    ipAddress?: string;
    paymentMethod?: CustomerPaymentMethod;
    cashierId?: string;
    useAdvance?: boolean;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.sale.findFirst({
        where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey },
        include: { items: true }
      });
      if (existing) return { sale: existing, reused: true };

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`sales-customer:${input.tenantId}:${input.customerId}`}, 0))`;
      const existingAfterLock = await tx.sale.findFirst({
        where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey },
        include: { items: true }
      });
      if (existingAfterLock) return { sale: existingAfterLock, reused: true };

      const tax = await this.gstTaxService.calculate({
        tenantId: input.tenantId,
        plantId: input.plantId,
        customerId: input.customerId,
        saleDate: input.salesDate,
        invoiceType: input.invoiceType,
        pricingTaxMode: input.pricingTaxMode,
        transportCharge: input.transportCharge,
        items: input.items.map((row) => ({
          itemType: "FINISHED_GOOD" as const,
          brickSizeId: row.brickSizeId,
          quantity: row.quantity,
          rate: row.rate
        }))
      }, tx);

      const subtotal = tax.subtotalAmount;
      const transportCharge = tax.transportCharge;
      const taxableAmount = tax.taxableAmount;
      const gstAmount = tax.gstAmount;
      const totalAmount = tax.totalAmount;
      if (!Number.isFinite(input.receivedAmount) || input.receivedAmount < 0) {
        throw new AppError("Paid amount cannot be negative", 400, "SALE_PAYMENT_INVALID");
      }
      const paidAmount = asMoney(input.receivedAmount);
      if (paidAmount.gt(totalAmount)) {
        throw new AppError("Paid amount cannot exceed total amount", 400, "SALE_PAYMENT_INVALID");
      }

      let summaryBefore = await tx.customerAccountSummary.findFirst({
        where: { tenantId: input.tenantId, customerId: input.customerId }
      });
      if (summaryBefore) {
        await tx.$executeRaw`SELECT id FROM "CustomerAccountSummary" WHERE id = ${summaryBefore.id}::uuid FOR UPDATE`;
        const lockedSummary = await tx.customerAccountSummary.findUnique({ where: { id: summaryBefore.id } });
        if (lockedSummary) summaryBefore = lockedSummary;
      }
      const availableAdvance = summaryBefore?.availableAdvance ?? new Prisma.Decimal(0);

      let advanceToApply = new Prisma.Decimal(0);
      if (input.useAdvance !== false && availableAdvance.gt(0)) {
        const maxEligible = totalAmount.sub(paidAmount);
        if (maxEligible.gt(0)) advanceToApply = Prisma.Decimal.min(maxEligible, availableAdvance);
      }

      const dueAmount = totalAmount.sub(advanceToApply);
      const paymentStatus = dueAmount.lte(0)
        ? SalesPaymentStatus.PAID
        : advanceToApply.gt(0)
          ? SalesPaymentStatus.PARTIAL
          : SalesPaymentStatus.DUE;

      const invoiceNumber = await this.nextGstInvoiceNumber(tx, input.tenantId, input.salesDate);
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

      // Snapshot tax facts immediately after the Sale row exists. Any failure below
      // rolls back Sale, stock, ledgers, payment and tax snapshots together.
      await this.gstTaxService.persistSnapshot(tx, {
        tenantId: input.tenantId,
        saleId: sale.id,
        calculation: tax
      });

      const aggregate = aggregateSaleItemQuantities(sale.items);
      for (const [brickSizeId, quantity] of aggregate.entries()) {
        const dec = await tx.finishedGoodsStock.updateMany({
          where: {
            tenantId: input.tenantId,
            plantId: sale.plantId,
            brickSizeId,
            availableQuantity: { gte: quantity }
          },
          data: { availableQuantity: { decrement: quantity } }
        });
        if (dec.count !== 1) throw new AppError(`Insufficient finished stock for brick ${brickSizeId}`, 400, "INSUFFICIENT_FINISHED_STOCK");
        const stock = await tx.finishedGoodsStock.findUniqueOrThrow({
          where: {
            tenantId_plantId_brickSizeId: {
              tenantId: input.tenantId,
              plantId: sale.plantId,
              brickSizeId
            }
          }
        });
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
            idempotencyKey: `${input.idempotencyKey}:advance`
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

      if (paidAmount.gt(0)) {
        await this.gstCustomerPaymentRepo.createPaymentWithLedgerAndSummaryTx(tx, {
          tenantId: input.tenantId,
          customerId: sale.customerId,
          amount: paidAmount,
          paymentMethod: input.paymentMethod ?? "CASH",
          paymentDate: sale.salesDate,
          receivedByUserId: input.userId,
          notes: `Settlement for sale ${sale.id}`,
          idempotencyKey: `${input.idempotencyKey}:sale-pay`,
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
          {
            tenantId: input.tenantId,
            saleId: sale.id,
            ledgerType: SalesLedgerType.SALE_CREATED,
            referenceType: "SALE",
            referenceId: sale.id,
            createdBy: input.userId,
            notes: `Sale created total ${sale.totalAmount.toString()}`
          },
          {
            tenantId: input.tenantId,
            saleId: sale.id,
            ledgerType: SalesLedgerType.STOCK_DEDUCTED,
            referenceType: "SALE",
            referenceId: sale.id,
            createdBy: input.userId,
            notes: "Stock deducted"
          },
          {
            tenantId: input.tenantId,
            saleId: sale.id,
            ledgerType: SalesLedgerType.INVOICE_GENERATED,
            referenceType: "SALE",
            referenceId: sale.id,
            createdBy: input.userId,
            notes: `${invoiceNumber} total ${sale.totalAmount.toString()}`
          }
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
          invoiceNumber,
          salesDate: sale.salesDate,
          subtotalAmount: subtotal,
          transportCharge,
          taxableAmount,
          gstAmount,
          totalAmount,
          paidAmount: finalSale.paidAmount,
          dueAmount: finalSale.dueAmount,
          transportNotes: sale.transportNotes,
          items: {
            create: tax.lines.map((line) => ({
              tenantId: input.tenantId,
              brickSizeId: line.brickSizeId,
              itemName: line.itemName,
              quantity: line.quantity,
              rate: line.rate,
              amount: line.lineAmount,
              gstAmount: line.taxAmount
            }))
          }
        }
      });

      await tx.auditLog.createMany({
        data: [
          {
            tenantId: input.tenantId,
            userId: input.userId,
            action: "SALE_CREATED",
            entityType: "sale",
            entityId: sale.id,
            newValue: finalSale as never,
            ipAddress: input.ipAddress
          },
          {
            tenantId: input.tenantId,
            userId: input.userId,
            action: "STOCK_DEDUCTED",
            entityType: "sale",
            entityId: sale.id,
            newValue: { saleId: sale.id } as never,
            ipAddress: input.ipAddress
          },
          {
            tenantId: input.tenantId,
            userId: input.userId,
            action: "INVOICE_GENERATED",
            entityType: "sale",
            entityId: sale.id,
            newValue: {
              invoiceNumber,
              taxEngineVersion: tax.taxEngineVersion,
              documentType: tax.documentType,
              cgstAmount: tax.cgstAmount.toString(),
              sgstAmount: tax.sgstAmount.toString(),
              igstAmount: tax.igstAmount.toString()
            } as never,
            ipAddress: input.ipAddress
          }
        ]
      });

      return { sale: finalSale, reused: false };
    }, { maxWait: 10000, timeout: 25000 });
  }
}
