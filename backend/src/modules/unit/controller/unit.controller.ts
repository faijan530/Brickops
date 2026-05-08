import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { UnitService } from "../service/unit.service";

export class UnitController {
  private readonly service = new UnitService();

  create = async (req: Request, res: Response): Promise<void> => {
    const unit = await this.service.create({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, ...req.body, ipAddress: req.ip });
    successResponse(res, "Unit created successfully", unit, StatusCodes.CREATED);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const units = await this.service.list(req.auth!.tenantId);
    successResponse(res, "Units fetched", units);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    await this.service.update({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, id: String(req.params.id), updates: req.body, ipAddress: req.ip });
    successResponse(res, "Unit updated successfully", {});
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.service.remove({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, id: String(req.params.id), ipAddress: req.ip });
    successResponse(res, "Unit deleted successfully", {});
  };
}
