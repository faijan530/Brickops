import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { MaterialAdjustmentService } from "../service/material-adjustment.service";
export class MaterialAdjustmentController { private readonly service = new MaterialAdjustmentService(); create = async (req: Request, res: Response): Promise<void> => { const result = await this.service.create({ ...req.body, tenantId: req.auth!.tenantId, userId: req.auth!.userId, ipAddress: req.ip }); successResponse(res, result.reused ? "Material adjustment already synced" : "Material adjustment created", result.adjustment, result.reused ? 200 : StatusCodes.CREATED); }; }

