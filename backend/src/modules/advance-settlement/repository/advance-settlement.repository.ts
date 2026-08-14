import { Prisma, VendorLedgerEntryType, CustomerLedgerEntryType, SalesPaymentStatus } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";

export class AdvanceSettlementRepository {
  async findById(tenantId: string, id: string) {
    return prisma.advanceSettlement.findFirst({
      where: { tenantId, id },
      include: {
        vendor: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } },
        purchase: { select: { id: true, totalAmount: true, paidAmount: true, dueAmount: true, advanceApplied: true, plantId: true } },
        sale: { select: { id: true, totalAmount: true, paidAmount: true, dueAmount: true, advanceApplied: true, plantId: true } }
      }
    });
  }

  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({
      where: { tenantId, userId, isActive: true },
      select: { plantId: true }
    });
  }

  async list(tenantId: string, page = 1, pageSize = 50, filters?: { vendorId?: string; customerId?: string; status?: "ACTIVE" | "REVERSED" }) {
    const where: Prisma.AdvanceSettlementWhereInput = {
      tenantId,
      ...(filters?.vendorId ? { vendorId: filters.vendorId } : {}),
      ...(filters?.customerId ? { customerId: filters.customerId } : {}),
      ...(filters?.status ? { status: filters.status } : {})
    };

    const [rows, total] = await Promise.all([
      prisma.advanceSettlement.findMany({
        where,
        include: {
          vendor: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true } },
          purchase: { select: { id: true, totalAmount: true, invoiceNumber: true } },
          sale: { select: { id: true, totalAmount: true, invoiceNumber: true } }
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.advanceSettlement.count({ where })
    ]);

    return { rows, total, page, pageSize };
  }

  reverseWithFinancials(input: {
    tenantId: string;
    settlementId: string;
    userId: string;
    reason: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const settlement = await tx.advanceSettlement.findFirst({
        where: { id: input.settlementId, tenantId: input.tenantId }
      });

      if (!settlement) {
        throw new AppError("Advance settlement not found", 404, "ADVANCE_SETTLEMENT_NOT_FOUND");
      }
      if (settlement.status === "REVERSED") {
        throw new AppError("Advance settlement is already reversed", 409, "ADVANCE_SETTLEMENT_ALREADY_REVERSED");
      }

      if (settlement.settlementType === "VENDOR_PURCHASE") {
        if (!settlement.vendorId || !settlement.purchaseId) {
          throw new AppError("Invalid vendor advance settlement record", 400, "INVALID_SETTLEMENT");
        }

        const purchase = await tx.materialPurchase.findFirst({
          where: { id: settlement.purchaseId, tenantId: input.tenantId }
        });
        if (!purchase) throw new AppError("Material purchase not found", 404, "MATERIAL_PURCHASE_NOT_FOUND");

        const newAdvanceApplied = purchase.advanceApplied.sub(settlement.amount);
        const newDueAmount = purchase.dueAmount.add(settlement.amount);
        const newPaymentStatus = newDueAmount.gte(purchase.totalAmount)
          ? "DUE"
          : (purchase.paidAmount.gt(0) || newAdvanceApplied.gt(0) ? "PARTIAL" : "DUE");

        await tx.materialPurchase.update({
          where: { id: purchase.id },
          data: {
            advanceApplied: Prisma.Decimal.max(new Prisma.Decimal(0), newAdvanceApplied),
            dueAmount: newDueAmount,
            paymentStatus: newPaymentStatus
          }
        });

        const summary = await tx.vendorAccountSummary.findFirst({
          where: { tenantId: input.tenantId, vendorId: settlement.vendorId }
        });

        let postOutstanding = settlement.amount;
        if (summary) {
          const updatedSummary = await tx.vendorAccountSummary.update({
            where: { id: summary.id },
            data: {
              availableAdvance: { increment: settlement.amount },
              currentOutstanding: { increment: settlement.amount }
            }
          });
          postOutstanding = updatedSummary.currentOutstanding;
        }

        await tx.vendorLedger.create({
          data: {
            tenantId: input.tenantId,
            vendorId: settlement.vendorId,
            createdBy: input.userId,
            referenceType: "ADVANCE_SETTLEMENT",
            referenceId: settlement.id,
            entryType: VendorLedgerEntryType.ADVANCE_REVERSAL,
            debit: settlement.amount,
            credit: new Prisma.Decimal(0),
            balanceAfter: postOutstanding,
            notes: `Advance settlement reversal: ${input.reason}`
          }
        });
      } else if (settlement.settlementType === "CUSTOMER_SALE") {
        if (!settlement.customerId || !settlement.saleId) {
          throw new AppError("Invalid customer advance settlement record", 400, "INVALID_SETTLEMENT");
        }

        const sale = await tx.sale.findFirst({
          where: { id: settlement.saleId, tenantId: input.tenantId }
        });
        if (!sale) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");

        const newAdvanceApplied = sale.advanceApplied.sub(settlement.amount);
        const newDueAmount = sale.dueAmount.add(settlement.amount);
        const newPaymentStatus = newDueAmount.gte(sale.totalAmount)
          ? SalesPaymentStatus.DUE
          : (sale.paidAmount.gt(0) || newAdvanceApplied.gt(0) ? SalesPaymentStatus.PARTIAL : SalesPaymentStatus.DUE);

        await tx.sale.update({
          where: { id: sale.id },
          data: {
            advanceApplied: Prisma.Decimal.max(new Prisma.Decimal(0), newAdvanceApplied),
            dueAmount: newDueAmount,
            paymentStatus: newPaymentStatus
          }
        });

        await tx.invoiceSnapshot.updateMany({
          where: { tenantId: input.tenantId, saleId: sale.id },
          data: {
            dueAmount: newDueAmount
          }
        });

        const summary = await tx.customerAccountSummary.findFirst({
          where: { tenantId: input.tenantId, customerId: settlement.customerId }
        });

        let postOutstanding = settlement.amount;
        if (summary) {
          const updatedSummary = await tx.customerAccountSummary.update({
            where: { id: summary.id },
            data: {
              availableAdvance: { increment: settlement.amount },
              currentOutstanding: { increment: settlement.amount }
            }
          });
          postOutstanding = updatedSummary.currentOutstanding;
        }

        await tx.customerLedger.create({
          data: {
            tenantId: input.tenantId,
            customerId: settlement.customerId,
            createdBy: input.userId,
            referenceType: "ADVANCE_SETTLEMENT",
            referenceId: settlement.id,
            entryType: CustomerLedgerEntryType.ADVANCE_REVERSAL,
            debit: settlement.amount,
            credit: new Prisma.Decimal(0),
            balanceAfter: postOutstanding,
            notes: `Advance settlement reversal: ${input.reason}`
          }
        });
      }

      const updated = await tx.advanceSettlement.update({
        where: { id: settlement.id },
        data: {
          status: "REVERSED",
          reversedAt: new Date(),
          reversedBy: input.userId,
          reversalReason: input.reason
        }
      });

      return updated;
    });
  }
}
