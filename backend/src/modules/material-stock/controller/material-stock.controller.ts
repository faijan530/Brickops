import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { MaterialStockService } from "../service/material-stock.service";
export class MaterialStockController {
  private readonly service = new MaterialStockService();
  list = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.list({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      lowOnly: req.query.lowOnly === "true"
    });
    successResponse(res, "Material stock fetched", rows);
  };
  summary = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.summary({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined
    });
    successResponse(res, "Material stock summary fetched", rows);
  };

  updateThreshold = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.updateThreshold({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      stockId: req.params.id as string,
      lowStockThreshold: Number(req.body.lowStockThreshold),
      ipAddress: req.ip
    });
    successResponse(res, "Material stock threshold updated", row);
  };

  updateRate = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.updateRate({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      stockId: req.params.id as string,
      unitRate: Number(req.body.unitRate),
      reason: req.body.reason as string,
      ipAddress: req.ip
    });
    successResponse(res, "Material stock rate updated", row);
  };
}

