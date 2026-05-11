import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { VendorSyncService } from "../service/vendor-sync.service";

export class VendorSyncController {
  private readonly service = new VendorSyncService();

  getSnapshot = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getSnapshot(req.auth!.tenantId);
    successResponse(res, "Vendor sync snapshot fetched", data);
  };
}
