import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { ExpenseDashboardService } from "../service/expense-dashboard.service";

export class ExpenseDashboardController {
  private readonly service = new ExpenseDashboardService();

  getSummary = async (req: Request, res: Response): Promise<void> => {
    const summary = await this.service.getSummary({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, ...req.query });
    successResponse(res, "Expense dashboard fetched successfully", summary);
  };
}
