import type { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { PlanUsageService } from "../../usage/service/plan-usage.service";
import { TenantSubscriptionService } from "../service/tenant-subscription.service";

export class TenantSubscriptionController {
  private readonly service = new TenantSubscriptionService();
  private readonly usage = new PlanUsageService();

  current = async (req: Request, res: Response) => {
    successResponse(res, "Subscription fetched", await this.service.current(req.auth!.tenantId));
  };

  currentUsage = async (req: Request, res: Response) => {
    successResponse(res, "Plan usage fetched", await this.usage.current(req.auth!.tenantId, true));
  };

  publicPlans = async (_req: Request, res: Response) => {
    successResponse(res, "Public plans fetched", await this.service.publicPlans());
  };
}
