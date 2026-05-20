import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { InvoiceType } from "@prisma/client";
import { InvoiceService } from "../service/invoice.service";

export class InvoiceController {
  private readonly service = new InvoiceService();

  list = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.listInvoices({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      customerName: typeof req.query.customerName === "string" ? req.query.customerName : undefined,
      invoiceType: typeof req.query.invoiceType === "string" ? (req.query.invoiceType as InvoiceType) : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined
    });
    successResponse(res, "Invoices fetched", data);
  };

  getBySaleId = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.getInvoice(req.auth!.tenantId, req.auth!.userId, String(req.params.saleId));
    successResponse(res, "Invoice fetched", row);
  };

  getPdfBySaleId = async (req: Request, res: Response): Promise<void> => {
    const pdf = await this.service.getInvoicePdf(req.auth!.tenantId, req.auth!.userId, String(req.params.saleId));
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename=invoice-${req.params.saleId}.pdf`);
    res.status(200).send(pdf);
  };
}
