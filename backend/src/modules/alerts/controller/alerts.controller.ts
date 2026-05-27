import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { AlertsService } from "../service/alerts.service";

export class AlertsController {
  private readonly service = new AlertsService();

  list = async (req: Request, res: Response) => {
    const data = await this.service.list({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      unresolvedOnly: typeof req.query.unresolvedOnly === "string" ? req.query.unresolvedOnly === "true" : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined
    });
    successResponse(res, "Alerts fetched", data);
  };

  resolve = async (req: Request, res: Response) => {
    const data = await this.service.resolve({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      id: String(req.params.id),
      ipAddress: req.ip
    });
    successResponse(res, "Alert resolved", data);
  };
}

