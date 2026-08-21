import type { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { TenantSubscriptionService } from "../service/tenant-subscription.service";

export class TenantSubscriptionController {
  private readonly service = new TenantSubscriptionService();

  current = async (req: Request, res: Response) => {
    successResponse(res, "Subscription fetched", await this.service.current(req.auth!.tenantId));
  };

  publicPlans = async (_req: Request, res: Response) => {
    successResponse(res, "Public plans fetched", await this.service.publicPlans());
  };
}
