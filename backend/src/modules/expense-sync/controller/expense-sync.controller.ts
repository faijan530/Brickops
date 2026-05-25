import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { ExpenseSyncService } from "../service/expense-sync.service";

export class ExpenseSyncController {
  private readonly service = new ExpenseSyncService();

  snapshot = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.snapshot({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, plantId: req.query.plantId as string | undefined });
    successResponse(res, "Expense sync snapshot fetched successfully", data);
  };
}
