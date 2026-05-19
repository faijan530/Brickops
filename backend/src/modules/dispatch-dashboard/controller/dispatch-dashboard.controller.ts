import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { DispatchDashboardService } from "../service/dispatch-dashboard.service";

export class DispatchDashboardController {
  private readonly service = new DispatchDashboardService();

  summary = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.summary(req.auth!.tenantId);
    successResponse(res, "Dispatch dashboard fetched", data);
  };
}
