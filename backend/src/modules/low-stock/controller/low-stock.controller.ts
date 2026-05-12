import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { LowStockService } from "../service/low-stock.service";
export class LowStockController {
  private readonly service = new LowStockService();
  list = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.list({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined
    });
    successResponse(res, "Low stock alerts fetched", rows.map((row) => this.service.toLowStockDto(row)));
  };
}

