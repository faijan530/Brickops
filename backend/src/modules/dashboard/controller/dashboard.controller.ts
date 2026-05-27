import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { DashboardService } from "../service/dashboard.service";

export class DashboardController {
  private readonly service = new DashboardService();

  summary = async (req: Request, res: Response) => {
    const data = await this.service.summary({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      ipAddress: req.ip
    });
    successResponse(res, "Dashboard summary fetched", data);
  };

  alerts = async (req: Request, res: Response) => {
    const data = await this.service.alerts({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      unresolvedOnly: typeof req.query.unresolvedOnly === "string" ? req.query.unresolvedOnly === "true" : undefined
    });
    successResponse(res, "Dashboard alerts fetched", data);
  };
}

