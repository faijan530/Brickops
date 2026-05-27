import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { DashboardSyncService } from "../service/dashboard-sync.service";

export class DashboardSyncController {
  private readonly service = new DashboardSyncService();

  getSnapshot = async (req: Request, res: Response) => {
    const data = await this.service.getSnapshot({ tenantId: req.auth!.tenantId, userId: req.auth!.userId });
    successResponse(res, "Dashboard sync snapshot fetched", data);
  };
}

