import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";

export class CustomerStatementService {
  async getStatement(input: { tenantId: string; customerId: string; dateFrom?: string; dateTo?: string; page?: number; pageSize?: number }) {
    const customer = await prisma.customer.findFirst({ where: { tenantId: input.tenantId, id: input.customerId, deletedAt: null } });
    if (!customer) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");

    const dateFrom = input.dateFrom ? new Date(input.dateFrom) : undefined;
    const dateTo = input.dateTo ? new Date(input.dateTo) : undefined;

    const where = {
      tenantId: input.tenantId,
      customerId: input.customerId,
      ...(dateFrom || dateTo
        ? {
            createdAt: {
              ...(dateFrom ? { gte: dateFrom } : {}),
              ...(dateTo ? { lte: dateTo } : {})
            }
          }
        : {})
    };

    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 100;

    const [summary, rows, total, openingAgg, totalsAgg] = await Promise.all([
      prisma.customerAccountSummary.findFirst({ where: { tenantId: input.tenantId, customerId: input.customerId } }),
      prisma.customerLedger.findMany({ where, orderBy: [{ createdAt: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize }),
      prisma.customerLedger.count({ where }),
      prisma.customerLedger.aggregate({
        where: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          ...(dateFrom ? { createdAt: { lt: dateFrom } } : {})
        },
        _sum: { debit: true, credit: true }
      }),
      prisma.customerLedger.aggregate({
        where,
        _sum: { debit: true, credit: true }
      })
    ]);

    const openingBalance = Number(openingAgg._sum.debit ?? 0) - Number(openingAgg._sum.credit ?? 0);
    const periodDebit = Number(totalsAgg._sum.debit ?? 0);
    const periodCredit = Number(totalsAgg._sum.credit ?? 0);
    const closingBalance = rows.length ? Number(rows[rows.length - 1].balanceAfter) : openingBalance;

    return {
      customer,
      summary,
      statement: {
        openingBalance,
        closingBalance,
        totals: {
          debit: periodDebit,
          credit: periodCredit,
          net: periodDebit - periodCredit
        },
        dateFrom: dateFrom?.toISOString() ?? null,
        dateTo: dateTo?.toISOString() ?? null
      },
      ledger: { rows, total, page, pageSize }
    };
  }
}
