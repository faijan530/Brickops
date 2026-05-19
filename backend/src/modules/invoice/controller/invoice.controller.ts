import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { InvoiceService } from "../service/invoice.service";

export class InvoiceController {
  private readonly service = new InvoiceService();

  getBySaleId = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.getInvoice(req.auth!.tenantId, String(req.params.saleId));
    successResponse(res, "Invoice fetched", row);
  };

  getPdfBySaleId = async (req: Request, res: Response): Promise<void> => {
    const pdf = await this.service.getInvoicePdf(req.auth!.tenantId, String(req.params.saleId));
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename=invoice-${req.params.saleId}.pdf`);
    res.status(200).send(pdf);
  };
}
