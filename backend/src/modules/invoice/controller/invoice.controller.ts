import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { InvoiceType } from "@prisma/client";
import { InvoiceProfileService } from "../service/invoice-profile.service";
import { InvoiceService } from "../service/invoice.service";

export class InvoiceController {
  private readonly service = new InvoiceService();
  private readonly profileService = new InvoiceProfileService();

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

  getProfile = async (req: Request, res: Response): Promise<void> => {
    const row = await this.profileService.getProfile(
      req.auth!.tenantId,
      req.auth!.userId,
      String(req.query.plantId)
    );
    successResponse(res, "Invoice profile fetched", row);
  };

  updateProfile = async (req: Request, res: Response): Promise<void> => {
    const row = await this.profileService.upsertProfile({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: req.body.plantId,
      businessName: req.body.businessName,
      legalName: req.body.legalName,
      addressLine1: req.body.addressLine1,
      addressLine2: req.body.addressLine2,
      city: req.body.city,
      district: req.body.district,
      state: req.body.state,
      stateCode: req.body.stateCode,
      postalCode: req.body.postalCode,
      phone: req.body.phone,
      email: req.body.email,
      invoiceTerms: req.body.invoiceTerms
    });
    successResponse(res, "Invoice profile updated", row);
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
