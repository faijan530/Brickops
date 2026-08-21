import type { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { BillingCancellationService } from "../service/billing-cancellation.service";
import { BillingChangeService } from "../service/billing-change.service";

export class BillingChangeController {
  private readonly service = new BillingChangeService();
  private readonly cancellationService = new BillingCancellationService();

  preview = async (req: Request, res: Response) => {
    successResponse(res, "Plan change preview generated", await this.service.preview(req.auth!.tenantId, req.body));
  };

  confirm = async (req: Request, res: Response) => {
    successResponse(res, "Plan change scheduled", await this.service.confirm(req.auth!.tenantId, req.body));
  };

  cancelScheduledPlanChange = async (req: Request, res: Response) => {
    successResponse(res, "Scheduled plan change cancelled", await this.service.cancelScheduledPlanChange(req.auth!.tenantId));
  };

  scheduleCancellation = async (req: Request, res: Response) => {
    successResponse(res, "Cancellation scheduled", await this.cancellationService.scheduleAtPeriodEnd(req.auth!.tenantId, req.body));
  };
}
