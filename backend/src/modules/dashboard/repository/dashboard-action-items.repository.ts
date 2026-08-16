import { prisma } from "../../../core/prisma/client";

type Scope = {
  tenantId: string;
  plantId?: string;
  plantIds?: string[];
  accountScope: "TENANT" | "PLANTS";
};

type Range = { from: Date; toExclusive: Date };
type Visibility = { operational: boolean; financial: boolean; labour: boolean; cashier: boolean };

export class DashboardActionItemsRepository {
  private plantFilter(scope: Scope) {
    if (scope.plantId) return { plantId: scope.plantId };
    if (scope.plantIds !== undefined) return { plantId: { in: scope.plantIds } };
    return {};
  }

  async lowStock(scope: Scope, take = 5) {
    return prisma.materialStock.findMany({
      where: {
        tenantId: scope.tenantId,
        ...this.plantFilter(scope),
        currentQuantity: { lt: prisma.materialStock.fields.lowStockThreshold }
      },
      select: {
        id: true,
        currentQuantity: true,
        lowStockThreshold: true,
        material: { select: { id: true, name: true } },
        unit: { select: { id: true, code: true } },
        plant: { select: { id: true, name: true } }
      },
      orderBy: [{ currentQuantity: "asc" }, { updatedAt: "asc" }],
      take
    });
  }

  async alerts(scope: Scope, take = 5) {
    return prisma.alert.findMany({
      where: {
        tenantId: scope.tenantId,
        ...this.plantFilter(scope),
        isResolved: false,
        severity: { in: ["CRITICAL", "HIGH"] }
      },
      select: {
        id: true,
        alertType: true,
        message: true,
        severity: true,
        createdAt: true,
        plant: { select: { id: true, name: true } }
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take
    });
  }

  async labourOutstanding(scope: Scope, take = 5) {
    return prisma.labourAccountSummary.findMany({
      where: {
        tenantId: scope.tenantId,
        ...this.plantFilter(scope),
        currentOutstanding: { gt: 0 }
      },
      select: {
        currentOutstanding: true,
        labour: { select: { id: true, name: true, mobile: true } },
        plant: { select: { id: true, name: true } }
      },
      orderBy: [{ currentOutstanding: "desc" }, { labourId: "asc" }],
      take
    });
  }

  async customerDue(scope: Scope, take = 5) {
    if (scope.accountScope === "TENANT") {
      const rows = await prisma.customerAccountSummary.findMany({
        where: { tenantId: scope.tenantId, currentOutstanding: { gt: 0 } },
        select: {
          currentOutstanding: true,
          availableAdvance: true,
          customer: { select: { id: true, name: true, mobile: true } }
        },
        orderBy: [{ currentOutstanding: "desc" }, { customerId: "asc" }],
        take
      });
      return rows.map((row) => ({
        customer: row.customer,
        amount: Number(row.currentOutstanding),
        availableAdvance: Number(row.availableAdvance),
        basis: "CUSTOMER_ACCOUNT_SUMMARY" as const
      }));
    }

    const groups = await prisma.sale.groupBy({
      by: ["customerId"],
      where: {
        tenantId: scope.tenantId,
        ...this.plantFilter(scope),
        salesStatus: "COMPLETED",
        dueAmount: { gt: 0 }
      },
      _sum: { dueAmount: true },
      orderBy: { _sum: { dueAmount: "desc" } },
      take
    });
    const customers = await prisma.customer.findMany({
      where: { tenantId: scope.tenantId, id: { in: groups.map((row) => row.customerId) } },
      select: { id: true, name: true, mobile: true }
    });
    return groups.map((row) => ({
      customer: customers.find((customer) => customer.id === row.customerId)!,
      amount: Number(row._sum.dueAmount ?? 0),
      availableAdvance: null,
      basis: "SCOPED_SALE_DUE" as const
    }));
  }

  async vendorPayable(scope: Scope, take = 5) {
    if (scope.accountScope === "TENANT") {
      const rows = await prisma.vendorAccountSummary.findMany({
        where: { tenantId: scope.tenantId, currentOutstanding: { gt: 0 } },
        select: {
          currentOutstanding: true,
          availableAdvance: true,
          vendor: { select: { id: true, name: true, mobile: true } }
        },
        orderBy: [{ currentOutstanding: "desc" }, { vendorId: "asc" }],
        take
      });
      return rows.map((row) => ({
        vendor: row.vendor,
        amount: Number(row.currentOutstanding),
        availableAdvance: Number(row.availableAdvance),
        basis: "VENDOR_ACCOUNT_SUMMARY" as const
      }));
    }

    const groups = await prisma.materialPurchase.groupBy({
      by: ["vendorId"],
      where: {
        tenantId: scope.tenantId,
        ...this.plantFilter(scope),
        dueAmount: { gt: 0 }
      },
      _sum: { dueAmount: true },
      orderBy: { _sum: { dueAmount: "desc" } },
      take
    });
    const vendors = await prisma.vendor.findMany({
      where: { tenantId: scope.tenantId, id: { in: groups.map((row) => row.vendorId) } },
      select: { id: true, name: true, mobile: true }
    });
    return groups.map((row) => ({
      vendor: vendors.find((vendor) => vendor.id === row.vendorId)!,
      amount: Number(row._sum.dueAmount ?? 0),
      availableAdvance: null,
      basis: "SCOPED_PURCHASE_DUE" as const
    }));
  }

  async recentSales(scope: Scope, range: Range, take = 5) {
    return prisma.sale.findMany({
      where: {
        tenantId: scope.tenantId,
        ...this.plantFilter(scope),
        salesStatus: "COMPLETED",
        salesDate: { gte: range.from, lt: range.toExclusive }
      },
      select: {
        id: true,
        invoiceNumber: true,
        salesDate: true,
        totalAmount: true,
        dueAmount: true,
        customer: { select: { id: true, name: true } },
        plant: { select: { id: true, name: true } }
      },
      orderBy: [{ salesDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      take
    });
  }

  async recentPurchases(scope: Scope, range: Range, take = 5) {
    return prisma.materialPurchase.findMany({
      where: {
        tenantId: scope.tenantId,
        ...this.plantFilter(scope),
        purchaseDate: { gte: range.from, lt: range.toExclusive }
      },
      select: {
        id: true,
        purchaseDate: true,
        totalAmount: true,
        dueAmount: true,
        vendor: { select: { id: true, name: true } },
        material: { select: { id: true, name: true } },
        plant: { select: { id: true, name: true } }
      },
      orderBy: [{ purchaseDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      take
    });
  }

  async recentCollections(scope: Scope, range: Range, take = 5) {
    if (scope.accountScope === "TENANT") {
      const rows = await prisma.customerPayment.findMany({
        where: {
          tenantId: scope.tenantId,
          status: "ACTIVE",
          paymentDate: { gte: range.from, lt: range.toExclusive }
        },
        select: {
          id: true,
          paymentDate: true,
          amount: true,
          paymentMethod: true,
          purpose: true,
          customer: { select: { id: true, name: true } }
        },
        orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        take
      });
      return rows.map((row) => ({ ...row, amount: Number(row.amount), plant: null, basis: "TENANT_PAYMENT" as const }));
    }

    const rows = await prisma.customerPaymentAllocation.findMany({
      where: {
        tenantId: scope.tenantId,
        payment: { tenantId: scope.tenantId, status: "ACTIVE", paymentDate: { gte: range.from, lt: range.toExclusive } },
        sale: { tenantId: scope.tenantId, salesStatus: "COMPLETED", ...this.plantFilter(scope) }
      },
      select: {
        id: true,
        amount: true,
        payment: {
          select: {
            id: true,
            paymentDate: true,
            paymentMethod: true,
            purpose: true,
            customer: { select: { id: true, name: true } }
          }
        },
        sale: { select: { id: true, plant: { select: { id: true, name: true } } } }
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take
    });
    return rows.map((row) => ({
      id: row.payment.id,
      paymentDate: row.payment.paymentDate,
      amount: Number(row.amount),
      paymentMethod: row.payment.paymentMethod,
      purpose: row.payment.purpose,
      customer: row.payment.customer,
      plant: row.sale.plant,
      saleId: row.sale.id,
      basis: "SCOPED_SALE_ALLOCATION" as const
    }));
  }

  async recentVendorPayments(scope: Scope, range: Range, take = 5) {
    const rows = await prisma.vendorPayment.findMany({
      where: {
        tenantId: scope.tenantId,
        ...(scope.accountScope === "TENANT" ? {} : this.plantFilter(scope)),
        paymentDate: { gte: range.from, lt: range.toExclusive }
      },
      select: {
        id: true,
        paymentDate: true,
        amount: true,
        paymentMethod: true,
        purpose: true,
        vendor: { select: { id: true, name: true } },
        plant: { select: { id: true, name: true } }
      },
      orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      take
    });
    return rows.map((row) => ({ ...row, amount: Number(row.amount) }));
  }

  async get(scope: Scope, range: Range, visibility: Visibility) {
    const [lowStock, alerts, labourOutstanding, customerDue, vendorPayable, recentSales, recentPurchases, recentCollections, recentVendorPayments] =
      await Promise.all([
        visibility.operational ? this.lowStock(scope) : Promise.resolve([]),
        visibility.operational ? this.alerts(scope) : Promise.resolve([]),
        visibility.labour ? this.labourOutstanding(scope) : Promise.resolve([]),
        visibility.financial ? this.customerDue(scope) : Promise.resolve([]),
        visibility.financial ? this.vendorPayable(scope) : Promise.resolve([]),
        visibility.financial ? this.recentSales(scope, range) : Promise.resolve([]),
        visibility.financial ? this.recentPurchases(scope, range) : Promise.resolve([]),
        visibility.financial ? this.recentCollections(scope, range) : Promise.resolve([]),
        visibility.financial ? this.recentVendorPayments(scope, range) : Promise.resolve([])
      ]);

    return {
      lowStock: lowStock.map((row) => ({ ...row, currentQuantity: Number(row.currentQuantity), lowStockThreshold: Number(row.lowStockThreshold) })),
      alerts,
      labourOutstanding: labourOutstanding.map((row) => ({ ...row, currentOutstanding: Number(row.currentOutstanding) })),
      customerDue,
      vendorPayable,
      recentSales: recentSales.map((row) => ({ ...row, totalAmount: Number(row.totalAmount), dueAmount: Number(row.dueAmount) })),
      recentPurchases: recentPurchases.map((row) => ({ ...row, totalAmount: Number(row.totalAmount), dueAmount: Number(row.dueAmount) })),
      recentCollections,
      recentVendorPayments
    };
  }
}
