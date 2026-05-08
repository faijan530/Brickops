import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { MaterialService } from "../service/material.service";

export class MaterialController {
  private readonly service = new MaterialService();
  create = async (req: Request, res: Response): Promise<void> => { const row = await this.service.create({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, ...req.body, ipAddress: req.ip }); successResponse(res, "Material created successfully", row, StatusCodes.CREATED); };
  list = async (req: Request, res: Response): Promise<void> => { const rows = await this.service.list(req.auth!.tenantId); successResponse(res, "Materials fetched", rows); };
  update = async (req: Request, res: Response): Promise<void> => { await this.service.update({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, id: String(req.params.id), updates: req.body, ipAddress: req.ip }); successResponse(res, "Material updated successfully", {}); };
  remove = async (req: Request, res: Response): Promise<void> => { await this.service.remove({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, id: String(req.params.id), ipAddress: req.ip }); successResponse(res, "Material deleted successfully", {}); };
}
