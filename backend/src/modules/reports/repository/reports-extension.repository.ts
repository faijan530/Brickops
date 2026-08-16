import { prisma } from "../../../core/prisma/client";

export type ReportScope = {
  tenantId: string;
  plantId?: string;
  plantIds?: string[];
  accountScope: "TENANT" | "PLANTS";
};

type DateRange = { from: Date; to: Date };

export class ReportsExtensionRepository {
  private plantFilter(scope: ReportScope) {
    if (scope.plantId) return { plantId: scope.plantId };
    if (scope.plantIds !== undefined) return { plantId: { in: scope.plantIds } };
    return {};
  }

  async customers(scope: ReportScope, page: number, pageSize: number) {
    if (scope.accountScope === "TENANT") {
      const where = { tenantId: scope.tenantId, deletedAt: null };
      const [rows, total] = await Promise.all([
        prisma.customer.findMany({
          where,
          select: {
            id: true, name: true, mobile: true, gstin: true, status: true,
            accountSummary: { select: { totalSales: true, totalReceived: true, currentOutstanding: true, availableAdvance: true, lastSaleDate: true, lastPaymentDate: true } }
          },
          orderBy: [{ name: "asc" }, { id: "asc" }],
          skip: (page - 1) * pageSize,
          take: pageSize
        }),
        prisma.customer.count({ where })
      ]);
      return {
        rows: rows.map((row) => ({
          id: row.id, name: row.name, mobile: row.mobile, gstin: row.gstin, status: row.status,
          totalSales: Number(row.accountSummary?.totalSales ?? 0),
          totalReceived: Number(row.accountSummary?.totalReceived ?? 0),
          currentDue: Number(row.accountSummary?.currentOutstanding ?? 0),
          availableAdvance: Number(row.accountSummary?.availableAdvance ?? 0),
          lastSaleDate: row.accountSummary?.lastSaleDate ?? null,
          lastPaymentDate: row.accountSummary?.lastPaymentDate ?? null,
          scopeBasis: "CUSTOMER_ACCOUNT_SUMMARY" as const
        })),
        total
      };
    }

    const plantFilter = this.plantFilter(scope);
    const where = { tenantId: scope.tenantId, deletedAt: null, sales: { some: { tenantId: scope.tenantId, salesStatus: "COMPLETED" as const, ...plantFilter } } };
    const [customers, total] = await Promise.all([
      prisma.customer.findMany({ where, select: { id: true, name: true, mobile: true, gstin: true, status: true }, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize }),
      prisma.customer.count({ where })
    ]);
    const ids = customers.map((row) => row.id);
    if (!ids.length) return { rows: [], total };
    const [sales, payments] = await Promise.all([
      prisma.sale.groupBy({ by: ["customerId"], where: { tenantId: scope.tenantId, customerId: { in: ids }, salesStatus: "COMPLETED", ...plantFilter }, _sum: { totalAmount: true, paidAmount: true, dueAmount: true }, _max: { salesDate: true } }),
      prisma.customerPaymentAllocation.findMany({
        where: { tenantId: scope.tenantId, sale: { tenantId: scope.tenantId, customerId: { in: ids }, salesStatus: "COMPLETED", ...plantFilter }, payment: { tenantId: scope.tenantId, status: "ACTIVE" } },
        select: { sale: { select: { customerId: true } }, payment: { select: { paymentDate: true } } },
        orderBy: { payment: { paymentDate: "desc" } }
      })
    ]);
    const lastPayment = new Map<string, Date>();
    for (const row of payments) if (!lastPayment.has(row.sale.customerId)) lastPayment.set(row.sale.customerId, row.payment.paymentDate);
    return {
      rows: customers.map((customer) => {
        const agg = sales.find((row) => row.customerId === customer.id);
        return { ...customer, totalSales: Number(agg?._sum.totalAmount ?? 0), totalReceived: Number(agg?._sum.paidAmount ?? 0), currentDue: Number(agg?._sum.dueAmount ?? 0), availableAdvance: null, lastSaleDate: agg?._max.salesDate ?? null, lastPaymentDate: lastPayment.get(customer.id) ?? null, scopeBasis: "SCOPED_SALES" as const };
      }),
      total
    };
  }

  async vendors(scope: ReportScope, page: number, pageSize: number) {
    if (scope.accountScope === "TENANT") {
      const where = { tenantId: scope.tenantId, deletedAt: null };
      const [rows, total] = await Promise.all([
        prisma.vendor.findMany({
          where,
          select: {
            id: true, name: true, mobile: true, gstin: true, status: true,
            accountSummary: { select: { totalPurchase: true, totalPaid: true, currentOutstanding: true, availableAdvance: true, lastPurchaseDate: true, lastPaymentDate: true } }
          },
          orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize
        }),
        prisma.vendor.count({ where })
      ]);
      return {
        rows: rows.map((row) => ({
          id: row.id, name: row.name, mobile: row.mobile, gstin: row.gstin, status: row.status,
          totalPurchases: Number(row.accountSummary?.totalPurchase ?? 0), totalPaid: Number(row.accountSummary?.totalPaid ?? 0), currentPayable: Number(row.accountSummary?.currentOutstanding ?? 0), availableAdvance: Number(row.accountSummary?.availableAdvance ?? 0), lastPurchaseDate: row.accountSummary?.lastPurchaseDate ?? null, lastPaymentDate: row.accountSummary?.lastPaymentDate ?? null, scopeBasis: "VENDOR_ACCOUNT_SUMMARY" as const
        })), total
      };
    }

    const plantFilter = this.plantFilter(scope);
    const where = { tenantId: scope.tenantId, deletedAt: null, materialPurchases: { some: { tenantId: scope.tenantId, ...plantFilter } } };
    const [vendors, total] = await Promise.all([
      prisma.vendor.findMany({ where, select: { id: true, name: true, mobile: true, gstin: true, status: true }, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize }),
      prisma.vendor.count({ where })
    ]);
    const ids = vendors.map((row) => row.id);
    if (!ids.length) return { rows: [], total };
    const [purchases, payments] = await Promise.all([
      prisma.materialPurchase.groupBy({ by: ["vendorId"], where: { tenantId: scope.tenantId, vendorId: { in: ids }, ...plantFilter }, _sum: { totalAmount: true, paidAmount: true, dueAmount: true }, _max: { purchaseDate: true } }),
      prisma.vendorPayment.findMany({ where: { tenantId: scope.tenantId, vendorId: { in: ids }, ...plantFilter }, select: { vendorId: true, paymentDate: true }, orderBy: { paymentDate: "desc" } })
    ]);
    const lastPayment = new Map<string, Date>();
    for (const row of payments) if (!lastPayment.has(row.vendorId)) lastPayment.set(row.vendorId, row.paymentDate);
    return {
      rows: vendors.map((vendor) => {
        const agg = purchases.find((row) => row.vendorId === vendor.id);
        return { ...vendor, totalPurchases: Number(agg?._sum.totalAmount ?? 0), totalPaid: Number(agg?._sum.paidAmount ?? 0), currentPayable: Number(agg?._sum.dueAmount ?? 0), availableAdvance: null, lastPurchaseDate: agg?._max.purchaseDate ?? null, lastPaymentDate: lastPayment.get(vendor.id) ?? null, scopeBasis: "SCOPED_PURCHASES" as const };
      }), total
    };
  }

  async labour(scope: ReportScope, range: DateRange, page: number, pageSize: number) {
    const plantFilter = this.plantFilter(scope);
    const where = { tenantId: scope.tenantId, ...plantFilter };
    const [summaries, total] = await Promise.all([
      prisma.labourAccountSummary.findMany({
        where,
        include: { labour: { select: { id: true, name: true, mobile: true, status: true, defaultLabourCategory: { select: { id: true, name: true } } } }, plant: { select: { id: true, name: true } } },
        orderBy: [{ currentOutstanding: "desc" }, { labourId: "asc" }], skip: (page - 1) * pageSize, take: pageSize
      }),
      prisma.labourAccountSummary.count({ where })
    ]);
    const ids = summaries.map((row) => row.labourId);
    if (!ids.length) return { rows: [], total };
    const [work, payments] = await Promise.all([
      prisma.labourWorkEntry.groupBy({ by: ["labourId"], where: { tenantId: scope.tenantId, labourId: { in: ids }, ...plantFilter, status: "ACTIVE", workDate: { gte: range.from, lte: range.to } }, _sum: { finalAmount: true }, _count: { _all: true } }),
      prisma.labourPayment.groupBy({ by: ["labourId"], where: { tenantId: scope.tenantId, labourId: { in: ids }, ...plantFilter, status: "ACTIVE", paymentDate: { gte: range.from, lte: range.to } }, _sum: { amount: true }, _count: { _all: true } })
    ]);
    return {
      rows: summaries.map((summary) => {
        const w = work.find((row) => row.labourId === summary.labourId);
        const p = payments.find((row) => row.labourId === summary.labourId);
        return { labour: summary.labour, plant: summary.plant, openingBalance: Number(summary.openingBalance), workAmountInPeriod: Number(w?._sum.finalAmount ?? 0), workEntriesInPeriod: w?._count._all ?? 0, paymentsInPeriod: Number(p?._sum.amount ?? 0), paymentCountInPeriod: p?._count._all ?? 0, totalWorkAmount: Number(summary.totalWorkAmount), totalPaidAmount: Number(summary.totalPaidAmount), currentOutstanding: Number(summary.currentOutstanding), lastWorkDate: summary.lastWorkDate, lastPaymentDate: summary.lastPaymentDate };
      }), total
    };
  }

  async cashiers(scope: ReportScope, range: DateRange, page: number, pageSize: number) {
    const where = { tenantId: scope.tenantId, ...this.plantFilter(scope) };
    const [cashiers, total] = await Promise.all([
      prisma.cashier.findMany({ where, include: { user: { select: { id: true, fullName: true } }, plant: { select: { id: true, name: true } } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize }),
      prisma.cashier.count({ where })
    ]);
    const ids = cashiers.map((row) => row.id);
    if (!ids.length) return { rows: [], total };
    const [allLedger, periodLedger, handovers] = await Promise.all([
      prisma.cashierLedger.groupBy({ by: ["cashierId"], where: { tenantId: scope.tenantId, cashierId: { in: ids }, status: "ACTIVE" }, _sum: { creditAmount: true, debitAmount: true } }),
      prisma.cashierLedger.groupBy({ by: ["cashierId"], where: { tenantId: scope.tenantId, cashierId: { in: ids }, status: "ACTIVE", transactionDate: { gte: range.from, lte: range.to } }, _sum: { creditAmount: true, debitAmount: true }, _count: { _all: true } }),
      prisma.cashHandover.groupBy({ by: ["cashierId"], where: { tenantId: scope.tenantId, cashierId: { in: ids }, handoverDate: { gte: range.from, lte: range.to } }, _sum: { amount: true }, _count: { _all: true } })
    ]);
    return {
      rows: cashiers.map((cashier) => {
        const all = allLedger.find((row) => row.cashierId === cashier.id);
        const period = periodLedger.find((row) => row.cashierId === cashier.id);
        const handover = handovers.find((row) => row.cashierId === cashier.id);
        return { id: cashier.id, user: cashier.user, plant: cashier.plant, isActive: cashier.isActive, openingBalance: Number(cashier.openingBalance), moneyInPeriod: Number(period?._sum.creditAmount ?? 0), moneyOutPeriod: Number(period?._sum.debitAmount ?? 0), transactionsInPeriod: period?._count._all ?? 0, handoverAmountInPeriod: Number(handover?._sum.amount ?? 0), handoverCountInPeriod: handover?._count._all ?? 0, currentAccountableBalance: Number(all?._sum.creditAmount ?? 0) - Number(all?._sum.debitAmount ?? 0) };
      }), total
    };
  }

  async purchases(scope: ReportScope, range: DateRange, page: number, pageSize: number) {
    const where = { tenantId: scope.tenantId, ...this.plantFilter(scope), purchaseDate: { gte: range.from, lte: range.to } };
    const [rows, total] = await Promise.all([
      prisma.materialPurchase.findMany({
        where,
        select: {
          id: true, purchaseDate: true, invoiceNumber: true, quantity: true, rate: true, materialAmount: true, transportCost: true,
          totalAmount: true, paidAmount: true, dueAmount: true, paymentStatus: true, paymentMethod: true, paymentNotes: true,
          plant: { select: { id: true, name: true } }, vendor: { select: { id: true, name: true } }, material: { select: { id: true, name: true } }, unit: { select: { id: true, code: true } }
        },
        orderBy: [{ purchaseDate: "desc" }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize
      }),
      prisma.materialPurchase.count({ where })
    ]);
    return { rows, total };
  }

  async collections(scope: ReportScope, range: DateRange, page: number, pageSize: number) {
    if (scope.accountScope === "TENANT") {
      const where = { tenantId: scope.tenantId, status: "ACTIVE" as const, paymentDate: { gte: range.from, lte: range.to } };
      const [rows, total] = await Promise.all([
        prisma.customerPayment.findMany({
          where,
          select: { id: true, paymentDate: true, amount: true, paymentMethod: true, purpose: true, appliedToOutstanding: true, advanceCreated: true, customer: { select: { id: true, name: true } }, receivedByUser: { select: { id: true, fullName: true } }, allocations: { select: { saleId: true, amount: true } } },
          orderBy: [{ paymentDate: "desc" }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize
        }),
        prisma.customerPayment.count({ where })
      ]);
      return { rows: rows.map((row) => ({ ...row, amount: Number(row.amount), appliedToOutstanding: Number(row.appliedToOutstanding), advanceCreated: Number(row.advanceCreated), allocations: row.allocations.map((allocation) => ({ saleId: allocation.saleId, amount: Number(allocation.amount) })), attribution: "TENANT_PAYMENT" as const })), total };
    }

    const plantFilter = this.plantFilter(scope);
    const where = { tenantId: scope.tenantId, payment: { tenantId: scope.tenantId, status: "ACTIVE" as const, paymentDate: { gte: range.from, lte: range.to } }, sale: { tenantId: scope.tenantId, salesStatus: "COMPLETED" as const, ...plantFilter } };
    const [rows, total] = await Promise.all([
      prisma.customerPaymentAllocation.findMany({
        where,
        select: { id: true, amount: true, payment: { select: { id: true, paymentDate: true, paymentMethod: true, purpose: true, receivedByUser: { select: { id: true, fullName: true } }, customer: { select: { id: true, name: true } } } }, sale: { select: { id: true, invoiceNumber: true, plant: { select: { id: true, name: true } } } } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize
      }),
      prisma.customerPaymentAllocation.count({ where })
    ]);
    return { rows: rows.map((row) => ({ ...row, amount: Number(row.amount), attribution: "SCOPED_SALE_ALLOCATION" as const })), total };
  }

  async vendorPayments(scope: ReportScope, range: DateRange, page: number, pageSize: number) {
    const where = { tenantId: scope.tenantId, ...(scope.accountScope === "TENANT" ? {} : this.plantFilter(scope)), paymentDate: { gte: range.from, lte: range.to } };
    const [rows, total] = await Promise.all([
      prisma.vendorPayment.findMany({
        where,
        select: { id: true, paymentDate: true, amount: true, paymentMethod: true, purpose: true, appliedToOutstanding: true, advanceCreated: true, notes: true, vendor: { select: { id: true, name: true } }, plant: { select: { id: true, name: true } }, paidByUser: { select: { id: true, fullName: true } } },
        orderBy: [{ paymentDate: "desc" }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize
      }),
      prisma.vendorPayment.count({ where })
    ]);
    return { rows: rows.map((row) => ({ ...row, amount: Number(row.amount), appliedToOutstanding: Number(row.appliedToOutstanding), advanceCreated: Number(row.advanceCreated) })), total };
  }

  async financialSummary(scope: ReportScope) {
    if (scope.accountScope === "TENANT") {
      const [customers, vendors, collected, paid, expenses, labour] = await Promise.all([
        prisma.customerAccountSummary.aggregate({ where: { tenantId: scope.tenantId }, _sum: { currentOutstanding: true, availableAdvance: true } }),
        prisma.vendorAccountSummary.aggregate({ where: { tenantId: scope.tenantId }, _sum: { currentOutstanding: true, availableAdvance: true } }),
        prisma.customerPayment.aggregate({ where: { tenantId: scope.tenantId, status: "ACTIVE" }, _sum: { amount: true } }),
        prisma.vendorPayment.aggregate({ where: { tenantId: scope.tenantId }, _sum: { amount: true } }),
        prisma.expense.aggregate({ where: { tenantId: scope.tenantId, status: "ACTIVE" }, _sum: { amount: true } }),
        prisma.labourWorkEntry.aggregate({ where: { tenantId: scope.tenantId, status: "ACTIVE" }, _sum: { finalAmount: true } })
      ]);
      return { customerOutstanding: Number(customers._sum.currentOutstanding ?? 0), customerAdvance: Number(customers._sum.availableAdvance ?? 0), vendorPayable: Number(vendors._sum.currentOutstanding ?? 0), vendorAdvance: Number(vendors._sum.availableAdvance ?? 0), paymentCollected: Number(collected._sum.amount ?? 0), paymentPaid: Number(paid._sum.amount ?? 0), expenseAmount: Number(expenses._sum.amount ?? 0), labourWorkCost: Number(labour._sum.finalAmount ?? 0), scopeBasis: "TENANT_ACCOUNTS" as const };
    }

    const plantFilter = this.plantFilter(scope);
    const [salesDue, purchaseDue, collected, paid, expenses, labour] = await Promise.all([
      prisma.sale.aggregate({ where: { tenantId: scope.tenantId, salesStatus: "COMPLETED", ...plantFilter }, _sum: { dueAmount: true } }),
      prisma.materialPurchase.aggregate({ where: { tenantId: scope.tenantId, ...plantFilter }, _sum: { dueAmount: true } }),
      prisma.customerPaymentAllocation.aggregate({ where: { tenantId: scope.tenantId, sale: { tenantId: scope.tenantId, salesStatus: "COMPLETED", ...plantFilter }, payment: { tenantId: scope.tenantId, status: "ACTIVE" } }, _sum: { amount: true } }),
      prisma.vendorPayment.aggregate({ where: { tenantId: scope.tenantId, ...plantFilter }, _sum: { amount: true } }),
      prisma.expense.aggregate({ where: { tenantId: scope.tenantId, status: "ACTIVE", ...plantFilter }, _sum: { amount: true } }),
      prisma.labourWorkEntry.aggregate({ where: { tenantId: scope.tenantId, status: "ACTIVE", ...plantFilter }, _sum: { finalAmount: true } })
    ]);
    return { customerOutstanding: Number(salesDue._sum.dueAmount ?? 0), customerAdvance: null, vendorPayable: Number(purchaseDue._sum.dueAmount ?? 0), vendorAdvance: null, paymentCollected: Number(collected._sum.amount ?? 0), paymentPaid: Number(paid._sum.amount ?? 0), expenseAmount: Number(expenses._sum.amount ?? 0), labourWorkCost: Number(labour._sum.finalAmount ?? 0), scopeBasis: "AUTHORIZED_PLANTS" as const };
  }
}
