import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { CustomerStatementService } from "../service/customer-statement.service";
import { prisma } from "../../../core/prisma/client";
import { buildCustomerStatementPdf } from "../service/customer-statement-pdf";

export class CustomerStatementController {
  private readonly service = new CustomerStatementService();

  getStatement = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getStatement({
      tenantId: req.auth!.tenantId,
      customerId: String(req.params.customerId),
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined
    });
    await prisma.auditLog.create({
      data: {
        tenantId: req.auth!.tenantId,
        userId: req.auth!.userId,
        action: "CUSTOMER_STATEMENT_GENERATED",
        entityType: "customer_statement",
        entityId: String(req.params.customerId),
        newValue: {
          customerId: String(req.params.customerId),
          dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : null,
          dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : null
        } as never,
        ipAddress: req.ip
      }
    });
    successResponse(res, "Customer statement fetched", data);
  };

  getPdfStatement = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getStatement({
      tenantId: req.auth!.tenantId,
      customerId: String(req.params.customerId),
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined
    });
    const tenant = await prisma.tenant.findUnique({ where: { id: req.auth!.tenantId }, select: { businessName: true } });
    await prisma.auditLog.create({
      data: {
        tenantId: req.auth!.tenantId,
        userId: req.auth!.userId,
        action: "CUSTOMER_STATEMENT_GENERATED",
        entityType: "customer_statement_pdf",
        entityId: String(req.params.customerId),
        newValue: {
          customerId: String(req.params.customerId),
          dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : null,
          dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : null
        } as never,
        ipAddress: req.ip
      }
    });
    const pdf = buildCustomerStatementPdf({
      companyName: tenant?.businessName ?? "BrickOps",
      customerName: data.customer.name,
      customerMobile: data.customer.mobile,
      customerGstin: data.customer.gstin,
      customerAddress: data.customer.address,
      statementPeriod: `${data.statement.dateFrom ?? "Beginning"} to ${data.statement.dateTo ?? "Now"}`,
      openingBalance: data.statement.openingBalance,
      closingBalance: data.statement.closingBalance,
      totalDebit: data.statement.totals.debit,
      totalCredit: data.statement.totals.credit,
      rows: data.ledger.rows.map((row) => ({
        date: row.createdAt.toISOString().slice(0, 10),
        entryType: row.entryType,
        debit: String(row.debit),
        credit: String(row.credit),
        balanceAfter: String(row.balanceAfter),
        notes: row.notes
      }))
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=customer-statement-${data.customer.id}.pdf`);
    res.send(pdf);
  };
}
