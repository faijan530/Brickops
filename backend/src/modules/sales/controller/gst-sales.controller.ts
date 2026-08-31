import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { GstSalesService } from "../service/gst-sales.service";

export class GstSalesController {
  private readonly service = new GstSalesService();

  create = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.create({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: req.body.plantId,
      customerId: req.body.customerId,
      salesDate: req.body.salesDate,
      notes: req.body.notes,
      transportNotes: req.body.transportNotes,
      idempotencyKey: req.body.idempotencyKey,
      invoiceType: req.body.invoiceType,
      pricingTaxMode: req.body.pricingTaxMode,
      receivedAmount: req.body.receivedAmount,
      transportCharge: req.body.transportCharge,
      items: req.body.items,
      ipAddress: req.ip,
      paymentMethod: req.body.paymentMethod,
      cashierId: req.body.cashierId,
      useAdvance: req.body.useAdvance
    });
    successResponse(res, result.reused ? "Sale already synced" : "Sale created", result.sale, result.reused ? StatusCodes.OK : StatusCodes.CREATED);
  };

  taxPreview = async (req: Request, res: Response): Promise<void> => {
    const calculation = await this.service.taxPreview({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ...req.body
    });
    successResponse(res, "Tax preview calculated", calculation);
  };

  getSetup = async (req: Request, res: Response): Promise<void> => {
    const setup = await this.service.getGstSetup({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: String(req.query.plantId)
    });
    successResponse(res, "GST setup fetched", setup);
  };

  upsertRegistration = async (req: Request, res: Response): Promise<void> => {
    const registration = await this.service.upsertGstRegistration({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ...req.body
    });
    successResponse(res, "GST registration settings saved", registration);
  };

  upsertItemProfile = async (req: Request, res: Response): Promise<void> => {
    const profile = await this.service.upsertItemTaxProfile({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ...req.body
    });
    successResponse(res, "Item tax profile saved", profile);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.getById(req.auth!.tenantId, req.auth!.userId, String(req.params.id));
    successResponse(res, "Sale fetched", row);
  };
}
