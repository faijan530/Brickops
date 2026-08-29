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
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { CustomerPaymentRepository } from "../../customer-payment/repository/customer-payment.repository";
import { assertOutstandingConsistent } from "../../customer-summary/service/reconciliation";
import { calculateSaleTotals } from "../service/sales-calculation";

const money = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(2);
const qty3 = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(3);
const cost4 = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(4);

type MaterialSaleItemInput = { materialId: string; quantity: number; rate: number };

type MaterialOptionRow = {
  materialId: string;
  name: string;
  unitId: string;
  unitName: string;
  unitCode: string;
  isSellable: boolean;
  defaultSaleRate: Prisma.Decimal | null;
  salesDescription: string | null;
  hsnCode: string | null;
  defaultGstRate: Prisma.Decimal | null;
  currentQuantity: Prisma.Decimal | null;
  averageUnitCost: Prisma.Decimal | null;
  inventoryValue: Prisma.Decimal | null;
  costMethod: string | null;
  isTrusted: boolean | null;
};

type MaterialSaleItemRow = {
  id: string;
  saleId: string;
  materialId: string;
  unitId: string;
  itemNameSnapshot: string;
  unitCodeSnapshot: string | null;
  quantity: Prisma.Decimal;
  rate: Prisma.Decimal;
  amount: Prisma.Decimal;
  costUnitRateSnapshot: Prisma.Decimal | null;
  costAmountSnapshot: Prisma.Decimal | null;
  costMethodSnapshot: string;
  costTrustedSnapshot: boolean;
  hsnCodeSnapshot: string | null;
  gstRateSnapshot: Prisma.Decimal | null;
};

export class MaterialSaleRepository {
  private readonly customerPaymentRepo = new CustomerPaymentRepository();

  async listMaterialOptions(input: { tenantId: string; plantId: string; includeNonSellable?: boolean }) {
    const filter = input.includeNonSellable ? Prisma.empty : Prisma.sql`AND COALESCE(c."isSellable", false) = true`;
    const rows = await prisma.$queryRaw<MaterialOptionRow[]>(Prisma.sql`
      SELECT
        m."id" AS "materialId",
        m."name",
        u."id" AS "unitId",
        u."name" AS "unitName",
        u."code" AS "unitCode",
        COALESCE(c."isSellable", false) AS "isSellable",
        c."defaultSaleRate",
        c."salesDescription",
        c."hsnCode",
        c."defaultGstRate",
        s."currentQuantity",
        v."averageUnitCost",
        v."inventoryValue",
        v."costMethod",
        v."isTrusted"
      FROM "MaterialType" m
      JOIN "Unit" u ON u."id" = m."unitId"
      LEFT JOIN "MaterialCommerceConfig" c
        ON c."tenantId" = m."tenantId" AND c."materialId" = m."id"
      LEFT JOIN "MaterialStock" s
        ON s."tenantId" = m."tenantId" AND s."plantId" = ${input.plantId}::uuid AND s."materialId" = m."id"
      LEFT JOIN "MaterialInventoryValuation" v
        ON v."tenantId" = m."tenantId" AND v."plantId" = ${input.plantId}::uuid AND v."materialId" = m."id"
      WHERE m."tenantId" = ${input.tenantId}::uuid
        AND m."status"::text = 'ACTIVE'
        AND m."deletedAt" IS NULL
        ${filter}
      ORDER BY m."name" ASC
    `);

    return rows.map((row) => ({
      ...row,
      currentQuantity: row.currentQuantity?.toString() ?? "0",
      defaultSaleRate: row.defaultSaleRate?.toString() ?? null,
      averageUnitCost: row.averageUnitCost?.toString() ?? null,
      inventoryValue: row.inventoryValue?.toString() ?? null,
      defaultGstRate: row.defaultGstRate?.toString() ?? null,
      costStatus: row.isTrusted ? "TRUSTED" : row.averageUnitCost !== null ? "NEEDS_CONFIRMATION" : "UNKNOWN"
    }));
  }

  async updateMaterialConfig(input: {
    tenantId: string;
    materialId: string;
    isSellable: boolean;
    defaultSaleRate?: number | null;
    salesDescription?: string | null;
    hsnCode?: string | null;
    defaultGstRate?: number | null;
  }) {
    const material = await prisma.materialType.findFirst({
      where: { tenantId: input.tenantId, id: input.materialId, deletedAt: null },
      select: { id: true }
    });
    if (!material) throw new AppError("Material not found", 404, "MATERIAL_NOT_FOUND");

    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO "MaterialCommerceConfig" (
        "id", "tenantId", "materialId", "isSellable", "defaultSaleRate", "salesDescription", "hsnCode", "defaultGstRate", "createdAt", "updatedAt"
      ) VALUES (
        ${randomUUID()}::uuid,
        ${input.tenantId}::uuid,
        ${input.materialId}::uuid,
        ${input.isSellable},
        ${input.defaultSaleRate === undefined || input.defaultSaleRate === null ? null : money(input.defaultSaleRate)},
        ${input.salesDescription ?? null},
        ${input.hsnCode ?? null},
        ${input.defaultGstRate === undefined || input.defaultGstRate === null ? null : new Prisma.Decimal(input.defaultGstRate).toDecimalPlaces(2)},
        NOW(), NOW()
      )
      ON CONFLICT ("tenantId", "materialId") DO UPDATE SET
        "isSellable" = EXCLUDED."isSellable",
        "defaultSaleRate" = EXCLUDED."defaultSaleRate",
        "salesDescription" = EXCLUDED."salesDescription",
        "hsnCode" = EXCLUDED."hsnCode",
        "defaultGstRate" = EXCLUDED."defaultGstRate",
        "updatedAt" = NOW()
    `);

    const rows = await prisma.$queryRaw<Array<{
      materialId: string;
      isSellable: boolean;
      defaultSaleRate: Prisma.Decimal | null;
      salesDescription: string | null;
      hsnCode: string | null;
      defaultGstRate: Prisma.Decimal | null;
    }>>(Prisma.sql`
      SELECT "materialId", "isSellable", "defaultSaleRate", "salesDescription", "hsnCode", "defaultGstRate"
      FROM "MaterialCommerceConfig"
      WHERE "tenantId" = ${input.tenantId}::uuid AND "materialId" = ${input.materialId}::uuid
    `);
    const row = rows[0]!;
    return {
      ...row,
      defaultSaleRate: row.defaultSaleRate?.toString() ?? null,
      defaultGstRate: row.defaultGstRate?.toString() ?? null
    };
  }

  async setValuationBaseline(input: {
    tenantId: string;
    plantId: string;
    materialId: string;
    unitCost: number;
    reason: string;
    userId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`material-value:${input.tenantId}:${input.plantId}:${input.materialId}`}, 0))`;
      const stock = await tx.materialStock.findFirst({
        where: { tenantId: input.tenantId, plantId: input.plantId, materialId: input.materialId },
        include: { material: { select: { name: true } }, unit: { select: { code: true } } }
      });
      if (!stock) throw new AppError("Material stock not found for selected plant", 404, "MATERIAL_STOCK_NOT_FOUND");

      const unitCost = cost4(input.unitCost);
      if (unitCost.lt(0)) throw new AppError("Unit cost cannot be negative", 400, "MATERIAL_COST_INVALID");
      const nextValue = stock.currentQuantity.mul(unitCost).toDecimalPlaces(4);

      const existing = await tx.$queryRaw<Array<{ inventoryValue: Prisma.Decimal }>>(Prisma.sql`
        SELECT "inventoryValue"
        FROM "MaterialInventoryValuation"
        WHERE "tenantId" = ${input.tenantId}::uuid
          AND "plantId" = ${input.plantId}::uuid
          AND "materialId" = ${input.materialId}::uuid
        FOR UPDATE
      `);
      const oldValue = existing[0]?.inventoryValue ?? new Prisma.Decimal(0);

      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "MaterialInventoryValuation" (
          "id", "tenantId", "plantId", "materialId", "averageUnitCost", "inventoryValue", "costMethod", "isTrusted", "updatedAt"
        ) VALUES (
          ${randomUUID()}::uuid, ${input.tenantId}::uuid, ${input.plantId}::uuid, ${input.materialId}::uuid,
          ${unitCost}, ${nextValue}, 'MANUAL_OPENING', true, NOW()
        )
        ON CONFLICT ("tenantId", "plantId", "materialId") DO UPDATE SET
          "averageUnitCost" = EXCLUDED."averageUnitCost",
          "inventoryValue" = EXCLUDED."inventoryValue",
          "costMethod" = 'MANUAL_OPENING',
          "isTrusted" = true,
          "updatedAt" = NOW()
      `);

      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "InventoryValueLedger" (
          "id", "tenantId", "plantId", "materialId", "movementType", "referenceType", "quantityDelta",
          "unitCostSnapshot", "valueDelta", "balanceQuantityAfter", "balanceValueAfter", "costMethod", "isTrusted", "notes", "createdBy"
        ) VALUES (
          ${randomUUID()}::uuid, ${input.tenantId}::uuid, ${input.plantId}::uuid, ${input.materialId}::uuid,
          'VALUATION_BASELINE', 'MANUAL', 0, ${unitCost}, ${nextValue.sub(oldValue).toDecimalPlaces(4)},
          ${stock.currentQuantity}, ${nextValue}, 'MANUAL_OPENING', true, ${input.reason}, ${input.userId}::uuid
        )
      `);

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "MATERIAL_VALUATION_BASELINE_SET",
          entityType: "material",
          entityId: input.materialId,
          oldValue: { inventoryValue: oldValue.toString() } as never,
          newValue: {
            plantId: input.plantId,
            unitCost: unitCost.toString(),
            inventoryValue: nextValue.toString(),
            reason: input.reason
          } as never
        }
      });

      return {
        materialId: input.materialId,
        plantId: input.plantId,
        materialName: stock.material.name,
        unitCode: stock.unit.code,
        currentQuantity: stock.currentQuantity.toString(),
        averageUnitCost: unitCost.toString(),
        inventoryValue: nextValue.toString(),
        costMethod: "MANUAL_OPENING",
        isTrusted: true
      };
    });
  }

  async findMaterialItemsForSaleIds(tenantId: string, saleIds: string[]) {
    if (!saleIds.length) return new Map<string, any[]>();
    const rows = await prisma.$queryRaw<MaterialSaleItemRow[]>(Prisma.sql`
      SELECT
        "id", "saleId", "materialId", "unitId", "itemNameSnapshot", "unitCodeSnapshot", "quantity", "rate", "amount",
        "costUnitRateSnapshot", "costAmountSnapshot", "costMethodSnapshot", "costTrustedSnapshot", "hsnCodeSnapshot", "gstRateSnapshot"
      FROM "SaleMaterialItem"
      WHERE "tenantId" = ${tenantId}::uuid AND "saleId" IN (${Prisma.join(saleIds.map((id) => Prisma.sql`${id}::uuid`))})
      ORDER BY "createdAt" ASC, "id" ASC
    `);
    const map = new Map<string, any[]>();
    for (const row of rows) {
      const item = {
        id: row.id,
        itemType: "MATERIAL" as const,
        materialId: row.materialId,
        unitId: row.unitId,
        itemName: row.itemNameSnapshot,
        itemNameSnapshot: row.itemNameSnapshot,
        unitCode: row.unitCodeSnapshot,
        unitCodeSnapshot: row.unitCodeSnapshot,
        quantity: row.quantity,
        rate: row.rate,
        amount: row.amount,
        costUnitRateSnapshot: row.costUnitRateSnapshot,
        costAmountSnapshot: row.costAmountSnapshot,
        costMethodSnapshot: row.costMethodSnapshot,
        costTrustedSnapshot: row.costTrustedSnapshot,
        hsnCodeSnapshot: row.hsnCodeSnapshot,
        gstRateSnapshot: row.gstRateSnapshot,
        brickSizeId: null,
        brickSize: null
      };
      const current = map.get(row.saleId) ?? [];
      current.push(item);
      map.set(row.saleId, current);
    }
    return map;
  }

  async isMaterialSale(tenantId: string, saleId: string) {
    const rows = await prisma.$queryRaw<Array<{ exists: boolean }>>(Prisma.sql`
      SELECT EXISTS(
        SELECT 1 FROM "SaleMaterialItem" WHERE "tenantId" = ${tenantId}::uuid AND "saleId" = ${saleId}::uuid
      ) AS "exists"
    `);
    return rows[0]?.exists ?? false;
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
      SET "lastSequence" = "lastSequence" + 1, "updatedAt" = NOW()
      WHERE "tenantId" = ${tenantId}::uuid AND "invoiceYear" = ${year}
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
    items: MaterialSaleItemInput[];
    ipAddress?: string;
    paymentMethod?: CustomerPaymentMethod;
    cashierId?: string;
    useAdvance?: boolean;
  }) {
    if (input.invoiceType === "GST") {
      throw new AppError(
        "GST material resale is disabled until item-level HSN/tax/place-of-supply invoicing is enabled. Use Non-GST only where legally applicable.",
        400,
        "MATERIAL_GST_REQUIRES_ITEM_TAX_ENGINE"
      );
    }

    const txResult = await prisma.$transaction(async (tx) => {
      const existing = await tx.sale.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existing) return { saleId: existing.id, reused: true };

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`sales-customer:${input.tenantId}:${input.customerId}`}, 0))`;
      for (const materialId of [...new Set(input.items.map((row) => row.materialId))].sort()) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`material-value:${input.tenantId}:${input.plantId}:${materialId}`}, 0))`;
      }

      const existingAfterLock = await tx.sale.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existingAfterLock) return { saleId: existingAfterLock.id, reused: true };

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
          createdBy: input.userId
        },
        include: { customer: true }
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
      }> = [];

      for (const row of input.items) {
        const optionRows = await tx.$queryRaw<Array<{
          materialId: string;
          name: string;
          unitId: string;
          unitCode: string;
          isSellable: boolean;
          hsnCode: string | null;
          defaultGstRate: Prisma.Decimal | null;
          currentQuantity: Prisma.Decimal;
          averageUnitCost: Prisma.Decimal | null;
          costMethod: string | null;
          isTrusted: boolean | null;
        }>>(Prisma.sql`
          SELECT
            m."id" AS "materialId", m."name", u."id" AS "unitId", u."code" AS "unitCode",
            COALESCE(c."isSellable", false) AS "isSellable", c."hsnCode", c."defaultGstRate",
            s."currentQuantity", v."averageUnitCost", v."costMethod", v."isTrusted"
          FROM "MaterialType" m
          JOIN "Unit" u ON u."id" = m."unitId"
          JOIN "MaterialStock" s ON s."tenantId" = m."tenantId" AND s."plantId" = ${input.plantId}::uuid AND s."materialId" = m."id"
          LEFT JOIN "MaterialCommerceConfig" c ON c."tenantId" = m."tenantId" AND c."materialId" = m."id"
          LEFT JOIN "MaterialInventoryValuation" v ON v."tenantId" = m."tenantId" AND v."plantId" = ${input.plantId}::uuid AND v."materialId" = m."id"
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
        const lineCost = quantity.mul(avgCost).toDecimalPlaces(4);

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
          where: { tenantId_plantId_materialId: { tenantId: input.tenantId, plantId: input.plantId, materialId: row.materialId } },
          select: { currentQuantity: true }
        });

        const itemId = randomUUID();
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "SaleMaterialItem" (
            "id", "tenantId", "saleId", "materialId", "unitId", "itemNameSnapshot", "unitCodeSnapshot", "quantity", "rate", "amount",
            "costUnitRateSnapshot", "costAmountSnapshot", "costMethodSnapshot", "costTrustedSnapshot", "hsnCodeSnapshot", "gstRateSnapshot", "createdAt"
          ) VALUES (
            ${itemId}::uuid, ${input.tenantId}::uuid, ${sale.id}::uuid, ${row.materialId}::uuid, ${material.unitId}::uuid,
            ${material.name}, ${material.unitCode}, ${quantity}, ${rate}, ${amount}, ${avgCost}, ${lineCost},
            ${material.costMethod ?? "MOVING_AVERAGE"}, ${material.isTrusted ?? false}, ${material.hsnCode}, ${material.defaultGstRate}, NOW()
          )
        `);

        const stockLedgerId = randomUUID();
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "MaterialStockLedger" (
            "id", "tenantId", "plantId", "materialId", "ledgerType", "referenceType", "referenceId", "quantity", "balanceAfter", "notes", "createdBy", "createdAt"
          ) VALUES (
            ${stockLedgerId}::uuid, ${input.tenantId}::uuid, ${input.plantId}::uuid, ${row.materialId}::uuid,
            'MATERIAL_SALE_OUT'::"MaterialStockLedgerType", 'SALE'::"InventoryReferenceType", ${sale.id}::uuid,
            ${quantity}, ${nextStock.currentQuantity}, ${`Direct material sale ${sale.id}`}, ${input.userId}::uuid, NOW()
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
          hsnCode: material.hsnCode,
          gstRate: material.defaultGstRate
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
        await this.customerPaymentRepo.createPaymentWithLedgerAndSummaryTx(tx, {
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
          { tenantId: input.tenantId, saleId: sale.id, ledgerType: SalesLedgerType.SALE_CREATED, referenceType: "SALE", referenceId: sale.id, createdBy: input.userId, notes: `Material sale created total ${sale.totalAmount.toString()}` },
          { tenantId: input.tenantId, saleId: sale.id, ledgerType: SalesLedgerType.STOCK_DEDUCTED, referenceType: "SALE", referenceId: sale.id, createdBy: input.userId, notes: "Material stock deducted" },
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
          invoiceNumber,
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
            create: materialItemsForInvoice.map((item) => ({
              tenantId: input.tenantId,
              brickSizeId: null,
              itemName: item.unitCode ? `${item.itemName} (${item.unitCode})` : item.itemName,
              quantity: item.quantity,
              rate: item.rate,
              amount: item.amount,
              gstAmount: new Prisma.Decimal(0)
            }))
          }
        }
      });

      await tx.auditLog.createMany({
        data: [
          { tenantId: input.tenantId, userId: input.userId, action: "MATERIAL_SALE_CREATED", entityType: "sale", entityId: sale.id, newValue: { invoiceNumber, itemCount: materialItemsForInvoice.length, totalAmount: totalAmount.toString() } as never, ipAddress: input.ipAddress },
          { tenantId: input.tenantId, userId: input.userId, action: "MATERIAL_STOCK_DEDUCTED", entityType: "sale", entityId: sale.id, newValue: { saleId: sale.id } as never, ipAddress: input.ipAddress },
          { tenantId: input.tenantId, userId: input.userId, action: "INVOICE_GENERATED", entityType: "sale", entityId: sale.id, newValue: { invoiceNumber } as never, ipAddress: input.ipAddress }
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

  async cancel(input: { tenantId: string; saleId: string; userId: string; idempotencyKey: string; ipAddress?: string }) {
    const txResult = await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findFirst({ where: { tenantId: input.tenantId, id: input.saleId } });
      if (!sale) return null;

      const materialItems = await tx.$queryRaw<MaterialSaleItemRow[]>(Prisma.sql`
        SELECT "id", "saleId", "materialId", "unitId", "itemNameSnapshot", "unitCodeSnapshot", "quantity", "rate", "amount",
          "costUnitRateSnapshot", "costAmountSnapshot", "costMethodSnapshot", "costTrustedSnapshot", "hsnCodeSnapshot", "gstRateSnapshot"
        FROM "SaleMaterialItem"
        WHERE "tenantId" = ${input.tenantId}::uuid AND "saleId" = ${sale.id}::uuid
        ORDER BY "createdAt" ASC, "id" ASC
      `);
      if (!materialItems.length) return null;

      const activeAllocationsCount = await tx.customerPaymentAllocation.count({
        where: { tenantId: input.tenantId, saleId: sale.id, payment: { status: CustomerPaymentStatus.ACTIVE } }
      });
      if (activeAllocationsCount > 0) {
        throw new AppError("This transaction has an active payment. Reverse the payment before cancelling the sale.", 400, "SALE_HAS_ACTIVE_PAYMENT");
      }
      const activeAdvanceSettlementCount = await tx.advanceSettlement.count({ where: { tenantId: input.tenantId, saleId: sale.id, status: "ACTIVE" } });
      if (activeAdvanceSettlementCount > 0) {
        throw new AppError("This sale has active advance settlements. Reverse them before cancelling the sale.", 400, "SALE_HAS_ACTIVE_ADVANCE_SETTLEMENT");
      }

      const replay = await tx.salesLedger.findFirst({
        where: { tenantId: input.tenantId, saleId: sale.id, ledgerType: SalesLedgerType.SALE_CANCELLED, notes: `cancel-idem:${input.idempotencyKey}` }
      });
      if (replay) return { saleId: sale.id };
      if (sale.salesStatus !== SalesStatus.COMPLETED) throw new AppError(`Invalid status transition ${sale.salesStatus} -> CANCELLED`, 400, "SALE_STATUS_INVALID_TRANSITION");

      const updated = await tx.sale.updateMany({
        where: { tenantId: input.tenantId, id: sale.id, salesStatus: SalesStatus.COMPLETED },
        data: { salesStatus: SalesStatus.CANCELLED }
      });
      if (updated.count !== 1) throw new AppError("Sale changed before cancellation", 409, "SALE_STATUS_STALE");

      const grouped = new Map<string, Prisma.Decimal>();
      for (const item of materialItems) grouped.set(item.materialId, (grouped.get(item.materialId) ?? new Prisma.Decimal(0)).add(item.quantity));
      for (const [materialId, quantity] of grouped) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`material-value:${input.tenantId}:${sale.plantId}:${materialId}`}, 0))`;
        const stock = await tx.materialStock.update({
          where: { tenantId_plantId_materialId: { tenantId: input.tenantId, plantId: sale.plantId, materialId } },
          data: { currentQuantity: { increment: quantity } },
          select: { currentQuantity: true }
        });
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "MaterialStockLedger" (
            "id", "tenantId", "plantId", "materialId", "ledgerType", "referenceType", "referenceId", "quantity", "balanceAfter", "notes", "createdBy", "createdAt"
          ) VALUES (
            ${randomUUID()}::uuid, ${input.tenantId}::uuid, ${sale.plantId}::uuid, ${materialId}::uuid,
            'MATERIAL_SALE_REVERSAL_IN'::"MaterialStockLedgerType", 'SALE'::"InventoryReferenceType", ${sale.id}::uuid,
            ${quantity}, ${stock.currentQuantity}, ${`Material sale cancellation ${sale.id}`}, ${input.userId}::uuid, NOW()
          )
        `);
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
            notes: `Material sale cancellation reversal ${sale.id}`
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
            notes: `Reverse received payment on material sale cancellation ${sale.id}`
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
          action: "MATERIAL_SALE_CANCELLED",
          entityType: "sale",
          entityId: sale.id,
          oldValue: { status: SalesStatus.COMPLETED } as never,
          newValue: { status: SalesStatus.CANCELLED, idempotencyKey: input.idempotencyKey } as never,
          ipAddress: input.ipAddress
        }
      });
      return { saleId: sale.id };
    }, { maxWait: 10000, timeout: 25000 });

    if (!txResult) return null;
    const sale = await prisma.sale.findFirst({
      where: { tenantId: input.tenantId, id: txResult.saleId },
      include: { customer: true, plant: true, ledgers: { orderBy: { createdAt: "asc" } } }
    });
    if (!sale) return null;
    const itemMap = await this.findMaterialItemsForSaleIds(input.tenantId, [sale.id]);
    return { ...sale, items: itemMap.get(sale.id) ?? [] };
  }
}
