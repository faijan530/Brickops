import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { DeliveryService } from "../service/delivery.service";

export class DeliveryController {
  private readonly service = new DeliveryService();

  create = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.create({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      dispatchId: req.body.dispatchId,
      deliveredAt: req.body.deliveredAt,
      deliveryPhotoUrl: req.body.deliveryPhotoUrl,
      idempotencyKey: req.body.idempotencyKey,
      ipAddress: req.ip
    });

    successResponse(res, result.reused ? "Delivery already synced" : "Delivery confirmed", result.delivery, result.reused ? StatusCodes.OK : StatusCodes.CREATED);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.list({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      saleId: typeof req.query.saleId === "string" ? req.query.saleId : undefined,
      dispatchId: typeof req.query.dispatchId === "string" ? req.query.dispatchId : undefined,
      deliveredBy: typeof req.query.deliveredBy === "string" ? req.query.deliveredBy : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      deliveredAtFrom: typeof req.query.deliveredAtFrom === "string" ? req.query.deliveredAtFrom : undefined,
      deliveredAtTo: typeof req.query.deliveredAtTo === "string" ? req.query.deliveredAtTo : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined
    });
    successResponse(res, "Deliveries fetched", rows);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.getById({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      deliveryId: String(req.params.id)
    });
    successResponse(res, "Delivery fetched", row);
  };
}
