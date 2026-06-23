import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { MaterialPurchaseService } from "../service/material-purchase.service";

export class MaterialPurchaseController {
  private readonly service = new MaterialPurchaseService();
  private toNumber = (value: unknown): number | undefined => {
    const parsed = typeof value === "string" ? Number(value) : value;
    return typeof parsed === "number" && Number.isFinite(parsed) ? parsed : undefined;
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.create({ ...req.body, tenantId: req.auth!.tenantId, userId: req.auth!.userId, ipAddress: req.ip });
    successResponse(res, result.reused ? "Material purchase already synced" : "Material purchase created", result.purchase, result.reused ? 200 : StatusCodes.CREATED);
  };
  list = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.list(req.auth!.tenantId, req.auth!.userId, this.toNumber(req.query.page), this.toNumber(req.query.pageSize), typeof req.query.plantId === "string" ? req.query.plantId : undefined);
    successResponse(res, "Material purchases fetched", rows);
  };
  getById = async (req: Request, res: Response): Promise<void> => {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const row = await this.service.findById(req.auth!.tenantId, req.auth!.userId, id);
    successResponse(res, "Material purchase fetched", row);
  };
  delete = async (req: Request, res: Response): Promise<void> => {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const reason = typeof req.body.reason === "string" ? req.body.reason : "";
    await this.service.delete({
      tenantId: req.auth!.tenantId,
      purchaseId: id,
      userId: req.auth!.userId,
      reason,
      ipAddress: req.ip
    });
    successResponse(res, "Material purchase deleted successfully", {});
  };
}

