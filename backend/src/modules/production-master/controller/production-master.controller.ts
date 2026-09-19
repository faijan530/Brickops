import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { ProductionMasterService } from "../service/production-master.service";

export class ProductionMasterController {
  private readonly service = new ProductionMasterService();

  listSupervisors = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.listSupervisorOptions({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: String(req.query.plantId)
    });
    successResponse(res, "Production supervisors fetched", rows);
  };

  listMachines = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.listMachines({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      status: typeof req.query.status === "string" ? req.query.status as "ACTIVE" | "INACTIVE" : undefined
    });
    successResponse(res, "Production machines fetched", rows);
  };

  createMachine = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.createMachine({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ...req.body,
      ipAddress: req.ip
    });
    successResponse(res, "Production machine created", row, StatusCodes.CREATED);
  };

  updateMachine = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.updateMachine({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      id: String(req.params.id),
      updates: req.body,
      ipAddress: req.ip
    });
    successResponse(res, "Production machine updated", row);
  };

  listShifts = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.listShifts({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      status: typeof req.query.status === "string" ? req.query.status as "ACTIVE" | "INACTIVE" : undefined
    });
    successResponse(res, "Production shifts fetched", rows);
  };

  createShift = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.createShift({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ...req.body,
      ipAddress: req.ip
    });
    successResponse(res, "Production shift created", row, StatusCodes.CREATED);
  };

  updateShift = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.updateShift({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      id: String(req.params.id),
      updates: req.body,
      ipAddress: req.ip
    });
    successResponse(res, "Production shift updated", row);
  };
}
