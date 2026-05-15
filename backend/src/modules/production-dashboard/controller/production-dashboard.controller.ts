import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { ProductionDashboardService } from "../service/production-dashboard.service";

export class ProductionDashboardController {
  private readonly service = new ProductionDashboardService();

  getSummary = async (req: Request, res: Response) => {
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const fromDate = typeof req.query.fromDate === "string" ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === "string" ? req.query.toDate : undefined;
    const preset = typeof req.query.preset === "string" ? (req.query.preset as "TODAY" | "WEEK" | "MONTH") : undefined;

    const data = await this.service.getSummary({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId,
      fromDate,
      toDate,
      preset
    });

    successResponse(res, "Production dashboard summary fetched", data);
  };
}
