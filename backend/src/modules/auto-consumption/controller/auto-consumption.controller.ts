import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { AutoConsumptionService } from "../service/auto-consumption.service";

export class AutoConsumptionController {
  private readonly service = new AutoConsumptionService();

  calculate = async (req: Request, res: Response) => {
    const result = await this.service.calculate({ tenantId: req.auth!.tenantId, ...req.body });
    successResponse(res, "Auto consumption calculated", result);
  };
}
