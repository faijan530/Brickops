import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { CustomerStatementService } from "../service/customer-statement.service";
import { prisma } from "../../../core/prisma/client";
import { buildCustomerStatementPdf } from "../service/customer-statement-pdf";

const safeFilePart = (value: string) => {
  const normalized = value.normalize("NFKD").replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, "-");
  return normalized.slice(0, 60) || "customer";
};

const unicodeFilePart = (value: string) =>
  value
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[\\/:"<>|?*]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60) || "customer";

const encodeRfc5987 = (value: string) =>
  encodeURIComponent(value).replace(/['()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );

export class CustomerStatementController {
  private readonly service = new CustomerStatementService();

  getStatement = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getStatement({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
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
    const dateFrom = typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined;
    const dateTo = typeof req.query.dateTo === "string" ? req.query.dateTo : undefined;
    const data = await this.service.getStatementExport({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      customerId: String(req.params.customerId),
      dateFrom,
      dateTo
    });

    const pdf = buildCustomerStatementPdf(data);

    await prisma.auditLog.create({
      data: {
        tenantId: req.auth!.tenantId,
        userId: req.auth!.userId,
        action: "CUSTOMER_STATEMENT_GENERATED",
        entityType: "customer_statement_pdf",
        entityId: String(req.params.customerId),
        newValue: {
          customerId: String(req.params.customerId),
          dateFrom: dateFrom ?? null,
          dateTo: dateTo ?? null,
          transactionCount: data.transactions.length,
          byteLength: pdf.length
        } as never,
        ipAddress: req.ip
      }
    });
    const period = data.period.dateFrom || data.period.dateTo
      ? `${data.period.dateFrom?.slice(0, 10) ?? "beginning"}-to-${data.period.dateTo?.slice(0, 10) ?? "now"}`
      : "all-time";
    const fileName = `${safeFilePart(data.customer.name)}-Statement-${period}.pdf`;
    const unicodeFileName = `${unicodeFilePart(data.customer.name)}-Statement-${period}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${fileName}"; filename*=UTF-8''${encodeRfc5987(unicodeFileName)}`
    );
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Length", String(pdf.length));
    res.send(pdf);
  };
}
