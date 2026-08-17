import type { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { BillingChangeService } from "../service/billing-change.service";

export class BillingChangeController {
  private readonly service = new BillingChangeService();

  preview = async (req: Request, res: Response) => {
    successResponse(res, "Plan change preview generated", await this.service.preview(req.auth!.tenantId, req.body));
  };

  confirm = async (req: Request, res: Response) => {
    successResponse(res, "Plan change scheduled", await this.service.confirm(req.auth!.tenantId, req.body));
  };
}
