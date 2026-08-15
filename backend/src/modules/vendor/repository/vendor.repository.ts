import { Prisma, VendorLedgerEntryType } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

type OpeningBalanceDto = {
  amount: Prisma.Decimal;
  balanceType: "WE_OWE" | "ADVANCE";
  asOfDate: string;
  remarks: string | null;
};

export class VendorRepository {
  private mapOpeningBalance(row?: { debit: Prisma.Decimal; credit: Prisma.Decimal; createdAt: Date; notes: string | null } | null): OpeningBalanceDto | null {
    if (!row) return null;
    const debit = new Prisma.Decimal(row.debit ?? 0);
    const credit = new Prisma.Decimal(row.credit ?? 0);
    const amount = debit.gt(0) ? debit : credit;
    if (amount.lte(0)) return null;

    return {
      amount,
      balanceType: debit.gt(0) ? "WE_OWE" : "ADVANCE",
      asOfDate: row.createdAt.toISOString(),
      remarks: row.notes ?? null
    };
  }

  private async attachOpeningBalance<T extends { id: string }>(tenantId: string, vendors: T[]) {
    if (!vendors.length) return vendors.map((vendor) => ({ ...vendor, openingBalance: null }));

    const openingRows = await prisma.vendorLedger.findMany({
      where: {
        tenantId,
        vendorId: { in: vendors.map((vendor) => vendor.id) },
        entryType: VendorLedgerEntryType.OPENING_BALANCE
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        vendorId: true,
        debit: true,
        credit: true,
        createdAt: true,
        notes: true
      }
    });

    const openingByVendor = new Map<string, OpeningBalanceDto | null>();
    for (const row of openingRows) {
      if (!openingByVendor.has(row.vendorId)) {
        openingByVendor.set(row.vendorId, this.mapOpeningBalance(row));
      }
    }

    return vendors.map((vendor) => ({
      ...vendor,
      openingBalance: openingByVendor.get(vendor.id) ?? null
    }));
  }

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
        const openingDate = openingBalance.asOfDate ? new Date(openingBalance.asOfDate) : new Date();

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
            notes: openingBalance.remarks ?? (isWeOwe ? "Opening Due" : "Opening Advance"),
            createdAt: openingDate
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
    }).then((vendors) => this.attachOpeningBalance(tenantId, vendors));
  }
  async findById(tenantId: string, id: string) {
    const vendor = await prisma.vendor.findFirst({
      where: { tenantId, id, deletedAt: null },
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
      }
    });
    if (!vendor) return null;

    const openingBalance = await prisma.vendorLedger.findFirst({
      where: { tenantId, vendorId: id, entryType: VendorLedgerEntryType.OPENING_BALANCE },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        debit: true,
        credit: true,
        createdAt: true,
        notes: true
      }
    });

    return {
      ...vendor,
      openingBalance: this.mapOpeningBalance(openingBalance)
    };
  }
  update(tenantId: string, id: string, updates: Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; district: string | null; state: string | null; notes: string | null; status: "ACTIVE" | "INACTIVE" }>) { return prisma.vendor.updateMany({ where: { tenantId, id, deletedAt: null }, data: updates }); }
  softDelete(tenantId: string, id: string) { return prisma.vendor.updateMany({ where: { tenantId, id, deletedAt: null }, data: { deletedAt: new Date(), status: "INACTIVE" } }); }
}
