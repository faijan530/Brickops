import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { BrickService } from "../service/brick.service";

export class BrickController {
  private readonly brickService = new BrickService();

  create = async (req: Request, res: Response): Promise<void> => {
    const brick = await this.brickService.create({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, ...req.body, ipAddress: req.ip });
    successResponse(res, "Brick size created successfully", brick, StatusCodes.CREATED);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const bricks = await this.brickService.list(req.auth!.tenantId);
    successResponse(res, "Brick sizes fetched", bricks);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    await this.brickService.update({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, id: String(req.params.id), updates: req.body, ipAddress: req.ip });
    successResponse(res, "Brick size updated successfully", {});
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.brickService.remove({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, id: String(req.params.id), ipAddress: req.ip });
    successResponse(res, "Brick size deleted successfully", {});
  };
}
