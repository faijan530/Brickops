import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { ProductionReportService } from "../service/production-report.service";

export class ProductionReportController {
  private readonly service = new ProductionReportService();

  historyFilterOptions = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.historyFilterOptions({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined
    });
    successResponse(res, "Production history filter options fetched", data);
  };

  directCost = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.directCost({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      period: typeof req.query.period === "string" ? req.query.period as any : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      brickSizeId: typeof req.query.brickSizeId === "string" ? req.query.brickSizeId : undefined,
      machineId: typeof req.query.machineId === "string" ? req.query.machineId : undefined,
      shiftId: typeof req.query.shiftId === "string" ? req.query.shiftId : undefined,
      supervisorUserId: typeof req.query.supervisorUserId === "string" ? req.query.supervisorUserId : undefined
    });
    successResponse(res, "Production direct cost report fetched", data);
  };

  productivity = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.productivity({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      period: typeof req.query.period === "string" ? req.query.period as any : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      brickSizeId: typeof req.query.brickSizeId === "string" ? req.query.brickSizeId : undefined,
      machineId: typeof req.query.machineId === "string" ? req.query.machineId : undefined,
      shiftId: typeof req.query.shiftId === "string" ? req.query.shiftId : undefined,
      supervisorUserId: typeof req.query.supervisorUserId === "string" ? req.query.supervisorUserId : undefined
    });
    successResponse(res, "Production productivity report fetched", data);
  };

  variance = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.variance({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      period: typeof req.query.period === "string" ? req.query.period as any : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      brickSizeId: typeof req.query.brickSizeId === "string" ? req.query.brickSizeId : undefined,
      machineId: typeof req.query.machineId === "string" ? req.query.machineId : undefined,
      shiftId: typeof req.query.shiftId === "string" ? req.query.shiftId : undefined,
      supervisorUserId: typeof req.query.supervisorUserId === "string" ? req.query.supervisorUserId : undefined
    });
    successResponse(res, "Production variance report fetched", data);
  };
}
