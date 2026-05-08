import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { MasterSyncService } from "../service/master-sync.service";

export class MasterSyncController {
  private readonly service = new MasterSyncService();

  getSnapshot = async (req: Request, res: Response): Promise<void> => {
    const snapshot = await this.service.getSnapshot(req.auth!.tenantId);
    successResponse(res, "Master sync snapshot fetched", snapshot);
  };

  getVersion = async (req: Request, res: Response): Promise<void> => {
    const version = await this.service.getVersion(req.auth!.tenantId);
    successResponse(res, "Master sync version fetched", version);
  };
}
