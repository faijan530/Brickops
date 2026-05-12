import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { InventorySyncService } from "../service/inventory-sync.service";
export class InventorySyncController {
  private readonly service = new InventorySyncService();
  getSnapshot = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.snapshot({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined
    });
    successResponse(res, "Inventory sync snapshot fetched", data);
  };
}

