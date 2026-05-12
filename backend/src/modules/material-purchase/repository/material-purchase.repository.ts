import { Prisma, VendorLedgerEntryType } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export class MaterialPurchaseRepository {
  findVendor(tenantId: string, vendorId: string) { return prisma.vendor.findFirst({ where: { tenantId, id: vendorId, deletedAt: null, status: "ACTIVE" } }); }
  findMaterial(tenantId: string, materialId: string) { return prisma.materialType.findFirst({ where: { tenantId, id: materialId, deletedAt: null, status: "ACTIVE" }, include: { unit: true } }); }
  findPlant(tenantId: string, plantId: string) { return prisma.plant.findFirst({ where: { tenantId, id: plantId, deletedAt: null, status: "ACTIVE" } }); }
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({
      where: { tenantId, userId },
      select: { plantId: true }
    });
  }
  list(tenantId: string, page = 1, pageSize = 50, plantId?: string, plantIds?: string[]) {
    const where = {
      tenantId,
      ...(plantId ? { plantId } : {}),
      ...(plantIds && !plantId ? { plantId: { in: plantIds } } : {})
    };
    return prisma.materialPurchase.findMany({ where, include: { vendor: true, material: { include: { unit: true } }, plant: true, createdByUser: { select: { id: true, fullName: true } } }, orderBy: [{ purchaseDate: "desc" }, { createdAt: "desc" }], skip: (page - 1) * pageSize, take: pageSize });
  }
  findById(tenantId: string, id: string) {
    return prisma.materialPurchase.findFirst({
      where: { tenantId, id },
      include: { vendor: true, material: { include: { unit: true } }, plant: true, createdByUser: { select: { id: true, fullName: true } } }
    });
  }
  createWithFinancials(input: { tenantId: string; plantId: string; vendorId: string; materialId: string; unitId: string; quantity: Prisma.Decimal; rate: Prisma.Decimal; materialAmount: Prisma.Decimal; transportCost: Prisma.Decimal; totalAmount: Prisma.Decimal; paymentStatus: "PAID" | "PARTIAL" | "DUE"; paidAmount: Prisma.Decimal; dueAmount: Prisma.Decimal; paymentMethod?: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE"; paymentDate?: Date; paymentNotes?: string; invoiceNumber?: string; purchaseDate: Date; notes?: string; idempotencyKey: string; createdBy: string; ipAddress?: string; }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.materialPurchase.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existing) return { purchase: existing, reused: true };
      const { ipAddress, ...purchaseData } = input;
      const purchase = await tx.materialPurchase.create({ data: purchaseData });
      const stockKey = { tenantId_plantId_materialId: { tenantId: input.tenantId, plantId: input.plantId, materialId: input.materialId } } as const;
      let nextStock;
      try {
        nextStock = await tx.materialStock.upsert({
          where: stockKey,
          update: { currentQuantity: { increment: input.quantity }, unitId: input.unitId },
          create: { tenantId: input.tenantId, plantId: input.plantId, materialId: input.materialId, unitId: input.unitId, currentQuantity: input.quantity }
        });
      } catch (error) {
        // Concurrent upserts can still race; fallback to a deterministic update.
        const known = error as Prisma.PrismaClientKnownRequestError;
        if (known.code !== "P2002") throw error;
        nextStock = await tx.materialStock.update({ where: stockKey, data: { currentQuantity: { increment: input.quantity }, unitId: input.unitId } });
      }
      await tx.materialStockLedger.create({ data: { tenantId: input.tenantId, plantId: input.plantId, materialId: input.materialId, ledgerType: "PURCHASE_IN", referenceType: "PURCHASE", referenceId: purchase.id, quantity: input.quantity, balanceAfter: nextStock.currentQuantity, notes: input.notes, createdBy: input.createdBy } });
      let summaryAfterPurchase = await tx.vendorAccountSummary.findFirst({ where: { tenantId: input.tenantId, vendorId: input.vendorId } });
      if (summaryAfterPurchase) {
        summaryAfterPurchase = await tx.vendorAccountSummary.update({
          where: { id: summaryAfterPurchase.id },
          data: {
            totalPurchase: { increment: input.totalAmount },
            currentOutstanding: { increment: input.totalAmount },
            lastPurchaseDate: input.purchaseDate
          }
        });
      } else {
        try {
          summaryAfterPurchase = await tx.vendorAccountSummary.create({
            data: {
              tenantId: input.tenantId,
              vendorId: input.vendorId,
              totalPurchase: input.totalAmount,
              totalPaid: new Prisma.Decimal(0),
              currentOutstanding: input.totalAmount,
              lastPurchaseDate: input.purchaseDate
            }
          });
        } catch (error) {
          // Concurrent create can race on unique vendor summary; fallback to update.
          const known = error as Prisma.PrismaClientKnownRequestError;
          if (known.code !== "P2002") throw error;
          const existingSummary = await tx.vendorAccountSummary.findFirstOrThrow({ where: { tenantId: input.tenantId, vendorId: input.vendorId } });
          summaryAfterPurchase = await tx.vendorAccountSummary.update({
            where: { id: existingSummary.id },
            data: {
              totalPurchase: { increment: input.totalAmount },
              currentOutstanding: { increment: input.totalAmount },
              lastPurchaseDate: input.purchaseDate
            }
          });
        }
      }
      const postPurchaseOutstanding = summaryAfterPurchase.currentOutstanding;
      await tx.vendorLedger.create({ data: { tenantId: input.tenantId, vendorId: input.vendorId, createdBy: input.createdBy, referenceType: "PURCHASE", referenceId: purchase.id, entryType: VendorLedgerEntryType.PURCHASE, debit: input.totalAmount, credit: 0, balanceAfter: postPurchaseOutstanding, notes: input.notes } });
      let paymentAuditRefId: string | undefined;
      let outstandingAfterPayment: Prisma.Decimal | undefined;
      if (input.paidAmount.greaterThan(0)) {
        const payment = await tx.vendorPayment.create({ data: { tenantId: input.tenantId, vendorId: input.vendorId, amount: input.paidAmount, paymentMethod: input.paymentMethod!, paymentDate: input.paymentDate ?? input.purchaseDate, paidByUserId: input.createdBy, notes: input.paymentNotes ?? input.notes, idempotencyKey: `${input.idempotencyKey}:pay` } });
        const summaryAfterPayment = await tx.vendorAccountSummary.update({
          where: { id: summaryAfterPurchase.id },
          data: {
            totalPaid: { increment: input.paidAmount },
            currentOutstanding: { decrement: input.paidAmount },
            lastPaymentDate: input.paymentDate ?? input.purchaseDate
          }
        });
        paymentAuditRefId = payment.id;
        outstandingAfterPayment = summaryAfterPayment.currentOutstanding;
        await tx.vendorLedger.create({ data: { tenantId: input.tenantId, vendorId: input.vendorId, createdBy: input.createdBy, referenceType: "PAYMENT", referenceId: payment.id, entryType: VendorLedgerEntryType.PAYMENT, debit: 0, credit: input.paidAmount, balanceAfter: summaryAfterPayment.currentOutstanding, notes: input.paymentNotes ?? input.notes } });
      }

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "VENDOR_PAYABLE_CREATED",
          entityType: "vendor",
          entityId: input.vendorId,
          newValue: {
            referenceType: "PURCHASE",
            referenceId: purchase.id,
            amount: input.totalAmount.toString()
          } as never,
          ipAddress
        }
      });
      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "VENDOR_LEDGER_UPDATED",
          entityType: "vendor",
          entityId: input.vendorId,
          newValue: {
            referenceType: "PURCHASE",
            referenceId: purchase.id,
            entryType: "PURCHASE"
          } as never,
          ipAddress
        }
      });
      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "VENDOR_OUTSTANDING_UPDATED",
          entityType: "vendor",
          entityId: input.vendorId,
          newValue: {
            currentOutstanding: postPurchaseOutstanding.toString(),
            referenceType: "PURCHASE",
            referenceId: purchase.id
          } as never,
          ipAddress
        }
      });
      if (input.paidAmount.greaterThan(0) && paymentAuditRefId && outstandingAfterPayment) {
        await tx.auditLog.create({
          data: {
            tenantId: input.tenantId,
            userId: input.createdBy,
            action: "VENDOR_LEDGER_UPDATED",
            entityType: "vendor",
            entityId: input.vendorId,
            newValue: {
              referenceType: "PAYMENT",
              referenceId: paymentAuditRefId,
              entryType: "PAYMENT"
            } as never,
            ipAddress
          }
        });
        await tx.auditLog.create({
          data: {
            tenantId: input.tenantId,
            userId: input.createdBy,
            action: "VENDOR_OUTSTANDING_UPDATED",
            entityType: "vendor",
            entityId: input.vendorId,
            newValue: {
              currentOutstanding: outstandingAfterPayment.toString(),
              referenceType: "PAYMENT",
              referenceId: paymentAuditRefId
            } as never,
            ipAddress
          }
        });
      }
      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "MATERIAL_PURCHASE_CREATED",
          entityType: "material_purchase",
          entityId: purchase.id,
          newValue: purchase as never,
          ipAddress
        }
      });
      return { purchase, reused: false };
    });
  }
}

