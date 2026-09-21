import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { resolveOperationalPlantScope } from "../../../shared/security/plant-scope";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const linkedSaleIdFromNotes = (value?: string | null) => {
  if (!value) return null;
  const match = value.match(/sale\s+([0-9a-f-]{36})/i);
  return match?.[1] && UUID_RE.test(match[1]) ? match[1] : null;
};

const customerFacingNote = (value?: string | null) => {
  const cleaned = value
    ?.replace(/\[sale_idem:[^\]]+\]\s*/gi, "")
    .replace(/settlement\s+for\s+sale\s+[0-9a-f-]{36}/gi, "Payment settlement")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi, "")
    .replace(/\s+/g, " ")
    .replace(/[:\-]\s*$/g, "")
    .trim();
  return cleaned || null;
};

const shortRef = (prefix: string, id: string) => `${prefix}-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

const chunk = <T>(values: T[], size = 500) => {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
  return result;
};

export const deriveStatementAvailableAdvance = (closingBalance: number) =>
  closingBalance < 0 ? Math.abs(closingBalance) : 0;

const statementLedgerSelect = {
  id: true,
  referenceType: true,
  referenceId: true,
  entryType: true,
  debit: true,
  credit: true,
  balanceAfter: true,
  notes: true,
  createdAt: true
} satisfies Prisma.CustomerLedgerSelect;

type StatementLedgerRow = Prisma.CustomerLedgerGetPayload<{ select: typeof statementLedgerSelect }>;

export type CustomerStatementExportItem = {
  name: string;
  code?: string | null;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
};

export type CustomerStatementExportTransaction = {
  id: string;
  date: string;
  type: string;
  reference: string;
  debit: number;
  credit: number;
  balanceAfter: number;
  note?: string | null;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  sale?: {
    invoiceNumber: string;
    salesStatus?: string | null;
    subtotalAmount: number;
    transportCharge: number;
    gstAmount: number;
    totalAmount: number;
    items: CustomerStatementExportItem[];
  } | null;
};

export type CustomerStatementExport = {
  business: {
    name: string;
    gstin?: string | null;
    address?: string | null;
    mobile?: string | null;
  };
  customer: {
    name: string;
    mobile?: string | null;
    gstin?: string | null;
    address?: string | null;
  };
  period: {
    dateFrom?: string | null;
    dateTo?: string | null;
    generatedAt: string;
  };
  summary: {
    openingBalance: number;
    totalDebit: number;
    totalCredit: number;
    totalBilling: number;
    paymentsReceived: number;
    otherDebits: number;
    otherCredits: number;
    closingBalance: number;
    currentOutstanding: number;
    availableAdvance: number;
  };
  materialSummary: Array<{
    name: string;
    code?: string | null;
    quantity: number;
    unit: string;
  }>;
  transactions: CustomerStatementExportTransaction[];
};

export class CustomerStatementService {
  private static readonly MAX_EXPORT_LEDGER_ROWS = 5_000;
  private static readonly MAX_EXPORT_ITEM_LINES = 20_000;

  private parseRange(input: { dateFrom?: string; dateTo?: string }) {
    const dateFrom = input.dateFrom ? new Date(input.dateFrom) : undefined;
    const dateTo = input.dateTo ? new Date(input.dateTo) : undefined;
    if (dateFrom && Number.isNaN(dateFrom.getTime())) {
      throw new AppError("Invalid statement start date", 400, "CUSTOMER_STATEMENT_DATE_INVALID");
    }
    if (dateTo && Number.isNaN(dateTo.getTime())) {
      throw new AppError("Invalid statement end date", 400, "CUSTOMER_STATEMENT_DATE_INVALID");
    }
    if (dateFrom && dateTo && dateFrom.getTime() > dateTo.getTime()) {
      throw new AppError(
        "Statement start date cannot be after end date",
        400,
        "CUSTOMER_STATEMENT_DATE_RANGE_INVALID"
      );
    }
    return { dateFrom, dateTo };
  }

  async resolveAuthorizedFinancialCustomerIds(input: {
    tenantId: string;
    userId: string;
  }): Promise<string[] | null> {
    const scope = await resolveOperationalPlantScope(input.tenantId, input.userId);
    if (scope.allPlants) return null;

    const salePlants = await prisma.sale.findMany({
      where: { tenantId: input.tenantId },
      distinct: ["customerId", "plantId"],
      select: { customerId: true, plantId: true }
    });

    const plantsByCustomer = new Map<string, Set<string>>();
    for (const row of salePlants) {
      const current = plantsByCustomer.get(row.customerId) ?? new Set<string>();
      current.add(row.plantId);
      plantsByCustomer.set(row.customerId, current);
    }

    const allowedPlants = new Set(scope.plantIds);
    return [...plantsByCustomer.entries()]
      .filter(([, plantIds]) =>
        plantIds.size > 0 && [...plantIds].every((plantId) => allowedPlants.has(plantId))
      )
      .map(([customerId]) => customerId);
  }

  async authorizeStatementAccess(input: {
    tenantId: string;
    userId: string;
    customerId: string;
  }) {
    const customer = await prisma.customer.findFirst({
      where: { tenantId: input.tenantId, id: input.customerId, deletedAt: null }
    });
    if (!customer) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");

    const scope = await resolveOperationalPlantScope(input.tenantId, input.userId);
    if (scope.allPlants) return customer;

    const salePlants = await prisma.sale.findMany({
      where: { tenantId: input.tenantId, customerId: input.customerId },
      distinct: ["plantId"],
      select: { plantId: true }
    });

    if (salePlants.length === 0) {
      throw new AppError(
        "This customer statement contains tenant-wide financial entries without a Plant-scoped sales history",
        403,
        "CUSTOMER_STATEMENT_SCOPE_UNVERIFIABLE",
        {
          userMessage:
            "This full customer statement cannot be safely limited to your Plant access. Ask the Owner to view or share it."
        }
      );
    }

    const allowed = new Set(scope.plantIds);
    if (salePlants.some((row) => !allowed.has(row.plantId))) {
      throw new AppError(
        "Customer statement spans Plants outside the user's access",
        403,
        "CUSTOMER_STATEMENT_PLANT_SCOPE_FORBIDDEN",
        {
          userMessage:
            "This customer has financial activity across Plants outside your access, so BrickOps cannot show a partial or misleading statement."
        }
      );
    }

    return customer;
  }

  private async listAllLedgerRows(tx: Prisma.TransactionClient, where: Prisma.CustomerLedgerWhereInput) {
    const rows: StatementLedgerRow[] = [];
    let cursorId: string | undefined;
    const batchSize = 500;

    while (true) {
      const batch = await tx.customerLedger.findMany({
        where,
        select: statementLedgerSelect,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: batchSize,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {})
      });
      rows.push(...batch);
      if (batch.length < batchSize) break;
      cursorId = batch[batch.length - 1].id;
    }

    return rows;
  }

  private buildWhere(input: { tenantId: string; customerId: string; dateFrom?: Date; dateTo?: Date }): Prisma.CustomerLedgerWhereInput {
    return {
      tenantId: input.tenantId,
      customerId: input.customerId,
      ...(input.dateFrom || input.dateTo
        ? {
            createdAt: {
              ...(input.dateFrom ? { gte: input.dateFrom } : {}),
              ...(input.dateTo ? { lte: input.dateTo } : {})
            }
          }
        : {})
    };
  }

  async getStatement(input: { tenantId: string; userId: string; customerId: string; dateFrom?: string; dateTo?: string; page?: number; pageSize?: number }) {
    const customer = await this.authorizeStatementAccess(input);
    const { dateFrom, dateTo } = this.parseRange(input);
    const where = this.buildWhere({ tenantId: input.tenantId, customerId: input.customerId, dateFrom, dateTo });

    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 100;

    const openingPromise = dateFrom
      ? prisma.customerLedger.aggregate({
          where: {
            tenantId: input.tenantId,
            customerId: input.customerId,
            createdAt: { lt: dateFrom }
          },
          _sum: { debit: true, credit: true }
        })
      : Promise.resolve({ _sum: { debit: null, credit: null } });

    const [summary, rows, total, openingAgg, totalsAgg] = await Promise.all([
      prisma.customerAccountSummary.findFirst({ where: { tenantId: input.tenantId, customerId: input.customerId } }),
      prisma.customerLedger.findMany({ where, orderBy: [{ createdAt: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize }),
      prisma.customerLedger.count({ where }),
      openingPromise,
      prisma.customerLedger.aggregate({
        where,
        _sum: { debit: true, credit: true }
      })
    ]);

    const openingBalance = dateFrom ? Number(openingAgg._sum.debit ?? 0) - Number(openingAgg._sum.credit ?? 0) : 0;
    const periodDebit = Number(totalsAgg._sum.debit ?? 0);
    const periodCredit = Number(totalsAgg._sum.credit ?? 0);
    const closingBalance = openingBalance + periodDebit - periodCredit;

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

  async getStatementExport(input: { tenantId: string; userId: string; customerId: string; dateFrom?: string; dateTo?: string }): Promise<CustomerStatementExport> {
    await this.authorizeStatementAccess(input);
    const { dateFrom, dateTo } = this.parseRange(input);
    const where = this.buildWhere({ tenantId: input.tenantId, customerId: input.customerId, dateFrom, dateTo });

    return prisma.$transaction(
      async (tx) => {
        const exportRowCount = await tx.customerLedger.count({ where });
        if (exportRowCount > CustomerStatementService.MAX_EXPORT_LEDGER_ROWS) {
          throw new AppError(
            "Customer statement is too large to export safely in one document",
            413,
            "CUSTOMER_STATEMENT_EXPORT_TOO_LARGE",
            {
              userMessage:
                "This statement is too large for one PDF. Select a smaller date range and try again."
            }
          );
        }

        const rowsPromise = this.listAllLedgerRows(tx, where);
        const [customer, tenant, accountSummary, rows, totalsAgg, openingAgg] = await Promise.all([
          tx.customer.findFirst({ where: { tenantId: input.tenantId, id: input.customerId, deletedAt: null } }),
          tx.tenant.findFirst({ where: { id: input.tenantId, deletedAt: null }, select: { businessName: true, gstin: true } }),
          tx.customerAccountSummary.findFirst({
            where: { tenantId: input.tenantId, customerId: input.customerId },
            select: { currentOutstanding: true, availableAdvance: true }
          }),
          rowsPromise,
          tx.customerLedger.aggregate({ where, _sum: { debit: true, credit: true } }),
          dateFrom
            ? tx.customerLedger.aggregate({
                where: { tenantId: input.tenantId, customerId: input.customerId, createdAt: { lt: dateFrom } },
                _sum: { debit: true, credit: true }
              })
            : Promise.resolve({ _sum: { debit: null, credit: null } })
        ]);

        if (!customer) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
        if (!tenant) throw new AppError("Tenant not found", 404, "TENANT_NOT_FOUND");

        const saleIds = Array.from(
          new Set(
            rows
              .flatMap((row) => [
                row.referenceId && UUID_RE.test(row.referenceId) ? row.referenceId : null,
                linkedSaleIdFromNotes(row.notes)
              ])
              .filter((value): value is string => Boolean(value))
          )
        );
        const paymentIds = Array.from(
          new Set(
            rows
              .filter((row) => row.referenceType === "PAYMENT" && row.referenceId)
              .map((row) => row.referenceId as string)
          )
        );

        const sales = (
          await Promise.all(
            chunk(saleIds).map((ids) =>
              tx.sale.findMany({
                where: { tenantId: input.tenantId, id: { in: ids } },
                include: {
                  items: { include: { brickSize: { select: { name: true, sizeLabel: true } } } },
                  invoiceSnapshot: { include: { items: true } },
                  plant: { select: { id: true, name: true, address: true, state: true, district: true, mobile: true } }
                }
              })
            )
          )
        ).flat();

        const itemLineCount = sales.reduce(
          (count, sale) => count + Math.max(sale.invoiceSnapshot?.items?.length ?? 0, sale.items.length),
          0
        );
        if (itemLineCount > CustomerStatementService.MAX_EXPORT_ITEM_LINES) {
          throw new AppError(
            "Customer statement has too many item lines to render safely",
            413,
            "CUSTOMER_STATEMENT_EXPORT_TOO_LARGE",
            {
              userMessage:
                "This statement contains too many sale line items for one PDF. Select a smaller date range and try again."
            }
          );
        }

        const payments = (
          await Promise.all(
            chunk(paymentIds).map((ids) =>
              tx.customerPayment.findMany({
                where: { tenantId: input.tenantId, id: { in: ids } },
                select: {
                  id: true,
                  paymentMethod: true,
                  paymentDate: true,
                  status: true,
                  notes: true
                }
              })
            )
          )
        ).flat();

        const saleMap = new Map(sales.map((sale) => [sale.id, sale]));
        const paymentMap = new Map(payments.map((payment) => [payment.id, payment]));

        const openingBalance = dateFrom ? Number(openingAgg._sum.debit ?? 0) - Number(openingAgg._sum.credit ?? 0) : 0;
        const totalDebit = Number(totalsAgg._sum.debit ?? 0);
        const totalCredit = Number(totalsAgg._sum.credit ?? 0);
        const closingBalance = openingBalance + totalDebit - totalCredit;

        let totalBilling = 0;
        let paymentsReceived = 0;
        let runningBalance = openingBalance;
        const materialMap = new Map<string, { name: string; code?: string | null; quantity: number; unit: string }>();

        const transactions: CustomerStatementExportTransaction[] = rows.map((row) => {
          const directSaleId = row.referenceId && UUID_RE.test(row.referenceId) && saleMap.has(row.referenceId) ? row.referenceId : null;
          const saleId = directSaleId ?? linkedSaleIdFromNotes(row.notes);
          const sale = saleId ? saleMap.get(saleId) : undefined;
          const payment = row.referenceType === "PAYMENT" && row.referenceId ? paymentMap.get(row.referenceId) : undefined;

          if (row.entryType === "SALE") totalBilling += Number(row.debit ?? 0);
          if (row.entryType === "PAYMENT") paymentsReceived += Number(row.credit ?? 0);

          let saleDto: CustomerStatementExportTransaction["sale"] = null;
          if (sale && row.entryType === "SALE") {
            const snapshot = sale.invoiceSnapshot;
            const liveItemByBrickSizeId = new Map(
              sale.items.map((item) => [item.brickSizeId, item])
            );
            const items: CustomerStatementExportItem[] = snapshot?.items?.length
              ? snapshot.items.map((item) => {
                  const liveItem = item.brickSizeId ? liveItemByBrickSizeId.get(item.brickSizeId) : undefined;
                  return {
                    name: item.itemName,
                    code: liveItem?.brickSize?.sizeLabel ?? null,
                    quantity: Number(item.quantity),
                    unit: "pcs",
                    rate: Number(item.rate),
                    amount: Number(item.amount)
                  };
                })
              : sale.items.map((item) => ({
                  name: item.brickSize?.name ?? "Brick",
                  code: item.brickSize?.sizeLabel ?? null,
                  quantity: Number(item.quantity),
                  unit: "pcs",
                  rate: Number(item.rate),
                  amount: Number(item.amount)
                }));

            if (sale.salesStatus !== "CANCELLED") {
              for (const item of items) {
                const key = `${item.name}|${item.code ?? ""}|${item.unit}`;
                const existing = materialMap.get(key);
                if (existing) existing.quantity += item.quantity;
                else materialMap.set(key, { name: item.name, code: item.code, quantity: item.quantity, unit: item.unit });
              }
            }

            saleDto = {
              invoiceNumber: snapshot?.invoiceNumber ?? sale.invoiceNumber ?? shortRef("SALE", sale.id),
              salesStatus: sale.salesStatus,
              subtotalAmount: Number(snapshot?.subtotalAmount ?? sale.subtotalAmount),
              transportCharge: Number(snapshot?.transportCharge ?? sale.transportCharge ?? 0),
              gstAmount: Number(snapshot?.gstAmount ?? sale.gstAmount ?? 0),
              totalAmount: Number(snapshot?.totalAmount ?? sale.totalAmount),
              items
            };
          }

          const type = String(row.entryType);
          const relatedInvoiceNumber = sale?.invoiceSnapshot?.invoiceNumber ?? sale?.invoiceNumber ?? null;
          const reference =
            saleDto?.invoiceNumber ??
            (payment
              ? shortRef("RCPT", payment.id)
              : relatedInvoiceNumber && type === "ADJUSTMENT"
                ? relatedInvoiceNumber
                : type === "OPENING_BALANCE"
                  ? shortRef("OPEN", row.id)
                  : type === "ADJUSTMENT"
                    ? shortRef("ADJ", row.id)
                    : type === "ADVANCE_APPLIED" || type === "ADVANCE_REVERSAL"
                      ? shortRef("ADV", row.id)
                      : shortRef("TXN", row.id));
          const effectiveDate =
            sale && row.entryType === "SALE"
              ? sale.salesDate
              : payment && row.entryType === "PAYMENT"
                ? payment.paymentDate
                : row.createdAt;

          const debit = Number(row.debit);
          const credit = Number(row.credit);
          runningBalance += debit - credit;

          return {
            id: row.id,
            date: effectiveDate.toISOString(),
            type,
            reference,
            debit,
            credit,
            balanceAfter: runningBalance,
            note: customerFacingNote(payment?.notes ?? row.notes),
            paymentMethod: payment?.paymentMethod ?? null,
            paymentStatus: payment?.status ?? null,
            sale: saleDto
          };
        });

        const salePlantIds = Array.from(new Set(sales.map((sale) => sale.plantId)));
        const singlePlant = salePlantIds.length === 1 ? sales.find((sale) => sale.plantId === salePlantIds[0])?.plant ?? null : null;

        return {
          business: {
            name: tenant.businessName,
            gstin: tenant.gstin,
            address: singlePlant?.address ?? null,
            mobile: singlePlant?.mobile ?? null
          },
          customer: {
            name: customer.name,
            mobile: customer.mobile,
            gstin: customer.gstin,
            address: customer.address
          },
          period: {
            dateFrom: dateFrom?.toISOString() ?? null,
            dateTo: dateTo?.toISOString() ?? null,
            generatedAt: new Date().toISOString()
          },
          summary: {
            openingBalance,
            totalDebit,
            totalCredit,
            totalBilling,
            paymentsReceived,
            otherDebits: Math.max(0, totalDebit - totalBilling),
            otherCredits: Math.max(0, totalCredit - paymentsReceived),
            closingBalance,
            currentOutstanding: Number(accountSummary?.currentOutstanding ?? Math.max(0, closingBalance)),
            availableAdvance: Number(accountSummary?.availableAdvance ?? deriveStatementAvailableAdvance(closingBalance))
          },
          materialSummary: Array.from(materialMap.values()).sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name)),
          transactions
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        maxWait: 5_000,
        timeout: 30_000
      }
    );
  }
}
