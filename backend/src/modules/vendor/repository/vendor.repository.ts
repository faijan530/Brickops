import { Prisma, VendorLedgerEntryType } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export class VendorRepository {
  create(
    tenantId: string,
    userId: string,
    input: {
      name: string;
      mobile?: string;
      gstin?: string;
      address?: string;
      district?: string;
      state?: string;
      notes?: string;
      openingBalance?: {
        amount: number;
        balanceType: "WE_OWE" | "ADVANCE";
        asOfDate?: string;
        remarks?: string;
      };
    }
  ) {
    return prisma.$transaction(async (tx) => {
      const { openingBalance, ...vendorData } = input;
      const vendor = await tx.vendor.create({ data: { tenantId, ...vendorData } });

      if (openingBalance && openingBalance.amount > 0) {
        const amount = new Prisma.Decimal(openingBalance.amount);
        const isWeOwe = openingBalance.balanceType === "WE_OWE";
        const currentOutstanding = isWeOwe ? amount : new Prisma.Decimal(0);
        const availableAdvance = isWeOwe ? new Prisma.Decimal(0) : amount;

        await tx.vendorAccountSummary.create({
          data: {
            tenantId,
            vendorId: vendor.id,
            totalPurchase: new Prisma.Decimal(0),
            totalPaid: new Prisma.Decimal(0),
            currentOutstanding,
            availableAdvance
          }
        });

        await tx.vendorLedger.create({
          data: {
            tenantId,
            vendorId: vendor.id,
            createdBy: userId,
            referenceType: "OPENING_BALANCE",
            referenceId: vendor.id,
            entryType: VendorLedgerEntryType.OPENING_BALANCE,
            debit: isWeOwe ? amount : new Prisma.Decimal(0),
            credit: isWeOwe ? new Prisma.Decimal(0) : amount,
            balanceAfter: currentOutstanding,
            notes: openingBalance.remarks ?? (isWeOwe ? "Opening Payable" : "Opening Vendor Advance")
          }
        });
      }

      return vendor;
    });
  }
  list(tenantId: string, query?: { search?: string; status?: "ACTIVE" | "INACTIVE" | "ALL"; page?: number; pageSize?: number }) {
    const page = query?.page ?? 1;
    const pageSize = query?.pageSize ?? 20;
    const where = {
      tenantId,
      deletedAt: null as null,
      ...(query?.status && query.status !== "ALL" ? { status: query.status } : {}),
      ...(query?.search
        ? {
            OR: [
              { name: { contains: query.search, mode: "insensitive" as const } },
              { mobile: { contains: query.search, mode: "insensitive" as const } },
              { gstin: { contains: query.search, mode: "insensitive" as const } }
            ]
          }
        : {})
    };

    return prisma.vendor.findMany({
      where,
      include: {
        accountSummary: {
          select: {
            totalPurchase: true,
            totalPaid: true,
            currentOutstanding: true,
            availableAdvance: true,
            lastPaymentDate: true,
            lastPurchaseDate: true,
            updatedAt: true
          }
        }
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize
    });
  }
  findById(tenantId: string, id: string) { return prisma.vendor.findFirst({ where: { tenantId, id, deletedAt: null } }); }
  update(tenantId: string, id: string, updates: Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; district: string | null; state: string | null; notes: string | null; status: "ACTIVE" | "INACTIVE" }>) { return prisma.vendor.updateMany({ where: { tenantId, id, deletedAt: null }, data: updates }); }
  softDelete(tenantId: string, id: string) { return prisma.vendor.updateMany({ where: { tenantId, id, deletedAt: null }, data: { deletedAt: new Date(), status: "INACTIVE" } }); }
}
