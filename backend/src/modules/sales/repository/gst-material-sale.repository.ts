import {
  CustomerLedgerEntryType,
  CustomerPaymentMethod,
  CustomerPaymentStatus,
  PaymentPurpose,
  Prisma,
  SalesLedgerType,
  SalesPaymentStatus,
  SalesStatus
} from "@prisma/client";
import { randomUUID } from "node:crypto";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { CustomerPaymentRepository } from "../../customer-payment/repository/customer-payment.repository";
import { assertOutstandingConsistent } from "../../customer-summary/service/reconciliation";
import { MaterialSaleRepository } from "./material-sale.repository";
import { GstTaxService, PricingTaxMode } from "../service/gst-tax.service";

const money = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
const qty3 = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);
const cost4 = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);

type MaterialSaleItemInput = { materialId: string; quantity: number; rate: number };

/** GST-aware material-sale create path. Existing valuation/cancel/read behaviour is inherited. */
export class GstMaterialSaleRepository extends MaterialSaleRepository {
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
      SET "lastSequence" = "lastSequence" + 1, "updatedAt" = NOW()
      WHERE "tenantId" = ${tenantId}::uuid AND "invoiceYear" = ${year}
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
    items: MaterialSaleItemInput[];
    ipAddress?: string;
    paymentMethod?: CustomerPaymentMethod;
    cashierId?: string;
    useAdvance?: boolean;
  }) {
    const txResult = await prisma.$transaction(async (tx) => {
      const existing = await tx.sale.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existing) return { saleId: existing.id, reused: true };

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`sales-customer:${input.tenantId}:${input.customerId}`}, 0))`;
      for (const materialId of [...new Set(input.items.map((row) => row.materialId))].sort()) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`material-value:${input.tenantId}:${input.plantId}:${materialId}`}, 0))`;
      }

      const existingAfterLock = await tx.sale.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existingAfterLock) return { saleId: existingAfterLock.id, reused: true };

      const tax = await this.gstTaxService.calculate({
        tenantId: input.tenantId,
        plantId: input.plantId,
        customerId: input.customerId,
        saleDate: input.salesDate,
        invoiceType: input.invoiceType,
        pricingTaxMode: input.pricingTaxMode,
        transportCharge: input.transportCharge,
        items: input.items.map((row) => ({
          itemType: "MATERIAL" as const,
          materialId: row.materialId,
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
      const paidAmount = money(input.receivedAmount);
      if (paidAmount.gt(totalAmount)) {
        throw new AppError("Paid amount cannot exceed total amount", 400, "SALE_PAYMENT_INVALID");
      }

      let summaryBefore = await tx.customerAccountSummary.findFirst({ where: { tenantId: input.tenantId, customerId: input.customerId } });
      if (summaryBefore) {
        await tx.$executeRaw`SELECT id FROM "CustomerAccountSummary" WHERE id = ${summaryBefore.id}::uuid FOR UPDATE`;
        summaryBefore = await tx.customerAccountSummary.findUnique({ where: { id: summaryBefore.id } });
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
          createdBy: input.userId
        },
        include: { customer: true }
      });

      await this.gstTaxService.persistSnapshot(tx, {
        tenantId: input.tenantId,
        saleId: sale.id,
        calculation: tax
      });

      const materialItemsForInvoice: Array<{
        materialId: string;
        itemName: string;
        unitCode: string | null;
        quantity: Prisma.Decimal;
        rate: Prisma.Decimal;
        amount: Prisma.Decimal;
        costUnit: Prisma.Decimal;
        costAmount: Prisma.Decimal;
        costMethod: string;
        costTrusted: boolean;
        hsnCode: string | null;
        gstRate: Prisma.Decimal | null;
        gstAmount: Prisma.Decimal;
      }> = [];

      for (let index = 0; index < input.items.length; index += 1) {
        const row = input.items[index]!;
        const taxLine = tax.lines[index]!;
        const optionRows = await tx.$queryRaw<Array<{
          materialId: string;
          name: string;
          unitId: string;
          unitCode: string;
          isSellable: boolean;
          currentQuantity: Prisma.Decimal;
          averageUnitCost: Prisma.Decimal | null;
          costMethod: string | null;
          isTrusted: boolean | null;
        }>>(Prisma.sql`
          SELECT
            m."id" AS "materialId", m."name", u."id" AS "unitId", u."code" AS "unitCode",
            COALESCE(c."isSellable", false) AS "isSellable",
            s."currentQuantity", v."averageUnitCost", v."costMethod", v."isTrusted"
          FROM "MaterialType" m
          JOIN "Unit" u ON u."id" = m."unitId"
          JOIN "MaterialStock" s
            ON s."tenantId" = m."tenantId" AND s."plantId" = ${input.plantId}::uuid AND s."materialId" = m."id"
          LEFT JOIN "MaterialCommerceConfig" c
            ON c."tenantId" = m."tenantId" AND c."materialId" = m."id"
          LEFT JOIN "MaterialInventoryValuation" v
            ON v."tenantId" = m."tenantId" AND v."plantId" = ${input.plantId}::uuid AND v."materialId" = m."id"
          WHERE m."tenantId" = ${input.tenantId}::uuid AND m."id" = ${row.materialId}::uuid
            AND m."status"::text = 'ACTIVE' AND m."deletedAt" IS NULL
          FOR UPDATE OF s
        `);
        const material = optionRows[0];
        if (!material) throw new AppError("Material stock not found or inactive", 404, "MATERIAL_STOCK_NOT_FOUND");
        if (!material.isSellable) throw new AppError(`${material.name} is not enabled for direct sale`, 400, "MATERIAL_NOT_SELLABLE");
        if (material.currentQuantity.lt(row.quantity)) {
          throw new AppError(
            `Insufficient stock for ${material.name}. Available ${material.currentQuantity.toString()} ${material.unitCode}`,
            400,
            "INSUFFICIENT_MATERIAL_STOCK"
          );
        }
        if (!material.averageUnitCost || !material.isTrusted) {
          throw new AppError(
            `Confirm the inventory cost baseline for ${material.name} before selling it directly.`,
            409,
            "MATERIAL_COST_BASELINE_REQUIRED"
          );
        }

        const quantity = qty3(row.quantity);
        const rate = money(row.rate);
        const amount = money(quantity.mul(rate));
        const avgCost = cost4(material.averageUnitCost);
        const lineCost = quantity.mul(avgCost).toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);

        const decremented = await tx.materialStock.updateMany({
          where: {
            tenantId: input.tenantId,
            plantId: input.plantId,
            materialId: row.materialId,
            currentQuantity: { gte: quantity }
          },
          data: { currentQuantity: { decrement: quantity } }
        });
        if (decremented.count !== 1) throw new AppError("Material stock changed before sale was saved", 409, "MATERIAL_STOCK_CONFLICT");
        const nextStock = await tx.materialStock.findUniqueOrThrow({
          where: {
            tenantId_plantId_materialId: {
              tenantId: input.tenantId,
              plantId: input.plantId,
              materialId: row.materialId
            }
          },
          select: { currentQuantity: true }
        });

        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "SaleMaterialItem" (
            "id", "tenantId", "saleId", "materialId", "unitId", "itemNameSnapshot", "unitCodeSnapshot", "quantity", "rate", "amount",
            "costUnitRateSnapshot", "costAmountSnapshot", "costMethodSnapshot", "costTrustedSnapshot", "hsnCodeSnapshot", "gstRateSnapshot", "createdAt"
          ) VALUES (
            ${randomUUID()}::uuid, ${input.tenantId}::uuid, ${sale.id}::uuid, ${row.materialId}::uuid, ${material.unitId}::uuid,
            ${material.name}, ${material.unitCode}, ${quantity}, ${rate}, ${amount}, ${avgCost}, ${lineCost},
            ${material.costMethod ?? "MOVING_AVERAGE"}, ${material.isTrusted ?? false}, ${taxLine.hsnCode}, ${taxLine.gstRate}, NOW()
          )
        `);

        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "MaterialStockLedger" (
            "id", "tenantId", "plantId", "materialId", "ledgerType", "referenceType", "referenceId", "quantity", "balanceAfter", "notes", "createdBy", "createdAt"
          ) VALUES (
            ${randomUUID()}::uuid, ${input.tenantId}::uuid, ${input.plantId}::uuid, ${row.materialId}::uuid,
            'MATERIAL_SALE_OUT'::"MaterialStockLedgerType", 'SALE'::"InventoryReferenceType", ${sale.id}::uuid,
            ${quantity}, ${nextStock.currentQuantity}, ${`Direct material sale ${sale.id}`}, ${input.userId}::uuid, NOW()
          )
        `);

        // Keep cost valuation unchanged by selling price/GST. Inventory value decreases at WAC only.
        const valuationRows = await tx.$queryRaw<Array<{ inventoryValue: Prisma.Decimal }>>(Prisma.sql`
          SELECT "inventoryValue" FROM "MaterialInventoryValuation"
          WHERE "tenantId"=${input.tenantId}::uuid AND "plantId"=${input.plantId}::uuid AND "materialId"=${row.materialId}::uuid
          FOR UPDATE
        `);
        const oldInventoryValue = valuationRows[0]?.inventoryValue ?? new Prisma.Decimal(0);
        const nextInventoryValue = Prisma.Decimal.max(new Prisma.Decimal(0), oldInventoryValue.sub(lineCost)).toDecimalPlaces(4);
        await tx.$executeRaw(Prisma.sql`
          UPDATE "MaterialInventoryValuation"
          SET "inventoryValue"=${nextInventoryValue}, "updatedAt"=NOW()
          WHERE "tenantId"=${input.tenantId}::uuid AND "plantId"=${input.plantId}::uuid AND "materialId"=${row.materialId}::uuid
        `);
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "InventoryValueLedger" (
            "id", "tenantId", "plantId", "materialId", "movementType", "referenceType", "referenceId", "quantityDelta",
            "unitCostSnapshot", "valueDelta", "balanceQuantityAfter", "balanceValueAfter", "costMethod", "isTrusted", "notes", "createdBy"
          ) VALUES (
            ${randomUUID()}::uuid, ${input.tenantId}::uuid, ${input.plantId}::uuid, ${row.materialId}::uuid,
            'SALE_OUT', 'SALE', ${sale.id}::uuid, ${quantity.neg()}, ${avgCost}, ${lineCost.neg()}, ${nextStock.currentQuantity},
            ${nextInventoryValue}, ${material.costMethod ?? "MOVING_AVERAGE"}, ${material.isTrusted ?? false}, ${`Direct material sale ${sale.id}`}, ${input.userId}::uuid
          )
        `);

        materialItemsForInvoice.push({
          materialId: row.materialId,
          itemName: material.name,
          unitCode: material.unitCode,
          quantity,
          rate,
          amount,
          costUnit: avgCost,
          costAmount: lineCost,
          costMethod: material.costMethod ?? "MOVING_AVERAGE",
          costTrusted: material.isTrusted ?? false,
          hsnCode: taxLine.hsnCode,
          gstRate: taxLine.gstRate,
          gstAmount: taxLine.taxAmount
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
            notes: `Customer advance applied to material sale: ₹${advanceToApply.toString()}`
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
          notes: `Settlement for material sale ${sale.id}`,
          idempotencyKey: `${input.idempotencyKey}:sale-pay`,
          cashierId: input.cashierId,
          preferredSaleId: sale.id,
          purpose: PaymentPurpose.AUTO
        });
      }

      const finalSale = await tx.sale.findUniqueOrThrow({ where: { id: sale.id }, include: { customer: true } });

      await tx.salesLedger.createMany({
        data: [
          {
            tenantId: input.tenantId,
            saleId: sale.id,
            ledgerType: SalesLedgerType.SALE_CREATED,
            referenceType: "SALE",
            referenceId: sale.id,
            createdBy: input.userId,
            notes: `Material sale created total ${sale.totalAmount.toString()}`
          },
          {
            tenantId: input.tenantId,
            saleId: sale.id,
            ledgerType: SalesLedgerType.STOCK_DEDUCTED,
            referenceType: "SALE",
            referenceId: sale.id,
            createdBy: input.userId,
            notes: "Material stock deducted"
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
            create: materialItemsForInvoice.map((item) => ({
              tenantId: input.tenantId,
              brickSizeId: null,
              itemName: item.unitCode ? `${item.itemName} (${item.unitCode})` : item.itemName,
              quantity: item.quantity,
              rate: item.rate,
              amount: item.amount,
              gstAmount: item.gstAmount
            }))
          }
        }
      });

      await tx.auditLog.createMany({
        data: [
          {
            tenantId: input.tenantId,
            userId: input.userId,
            action: "MATERIAL_SALE_CREATED",
            entityType: "sale",
            entityId: sale.id,
            newValue: {
              invoiceNumber,
              itemCount: materialItemsForInvoice.length,
              totalAmount: totalAmount.toString(),
              taxEngineVersion: tax.taxEngineVersion
            } as never,
            ipAddress: input.ipAddress
          },
          {
            tenantId: input.tenantId,
            userId: input.userId,
            action: "MATERIAL_STOCK_DEDUCTED",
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
              documentType: tax.documentType,
              cgstAmount: tax.cgstAmount.toString(),
              sgstAmount: tax.sgstAmount.toString(),
              igstAmount: tax.igstAmount.toString()
            } as never,
            ipAddress: input.ipAddress
          }
        ]
      });

      return { saleId: sale.id, reused: false };
    }, { maxWait: 10000, timeout: 25000 });

    const sale = await prisma.sale.findFirstOrThrow({
      where: { tenantId: input.tenantId, id: txResult.saleId },
      include: { customer: true, plant: true, ledgers: { orderBy: { createdAt: "asc" } } }
    });
    const itemMap = await this.findMaterialItemsForSaleIds(input.tenantId, [sale.id]);
    return { sale: { ...sale, items: itemMap.get(sale.id) ?? [] }, reused: txResult.reused };
  }
}
