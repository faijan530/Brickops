import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { ExpenseReportService } from "../service/expense-report.service";

export class ExpenseReportController {
  private readonly service = new ExpenseReportService();

  daily = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.daily({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, ...req.query });
    successResponse(res, "Daily expense report fetched successfully", data);
  };

  monthly = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.monthly({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, ...req.query });
    successResponse(res, "Monthly expense report fetched successfully", data);
  };

  plantWise = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.plantWise({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, ...req.query });
    successResponse(res, "Plant-wise expense report fetched successfully", data);
  };
}
