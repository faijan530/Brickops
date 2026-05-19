import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { FinishedStockService } from "../service/finished-stock.service";

export class FinishedStockController {
  private readonly service = new FinishedStockService();

  list = async (req: Request, res: Response) => {
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const brickSizeId = typeof req.query.brickSizeId === "string" ? req.query.brickSizeId : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 50;

    const items = await this.service.list({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, plantId, brickSizeId, search, page, pageSize });
    successResponse(res, "Finished stock fetched", items);
  };

  getSummary = async (req: Request, res: Response) => {
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const summary = await this.service.getSummary({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, plantId });
    successResponse(res, "Finished stock summary fetched", summary);
  };

  getAvailability = async (req: Request, res: Response) => {
    const plantId = String(req.query.plantId);
    const brickSizeIds = String(req.query.brickSizeIds)
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);
    const rows = await this.service.availability({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId,
      brickSizeIds
    });
    successResponse(res, "Finished stock availability fetched", rows);
  };
}
