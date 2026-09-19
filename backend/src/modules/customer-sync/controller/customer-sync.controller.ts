import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { CustomerSyncService } from "../service/customer-sync.service";

export class CustomerSyncController {
  private readonly service = new CustomerSyncService();

  snapshot = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getSnapshot(req.auth!.tenantId, req.auth!.userId);
    successResponse(res, "Customer sync snapshot fetched", data);
  };
}
