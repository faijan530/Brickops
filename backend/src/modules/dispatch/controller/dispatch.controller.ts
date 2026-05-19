import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { DispatchStatus } from "@prisma/client";
import { DispatchService } from "../service/dispatch.service";

export class DispatchController {
  private readonly service = new DispatchService();

  create = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.create({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      saleId: req.body.saleId,
      vehicleNumber: req.body.vehicleNumber,
      driverName: req.body.driverName,
      driverPhone: req.body.driverPhone,
      dispatchDate: req.body.dispatchDate,
      loadingNotes: req.body.loadingNotes,
      idempotencyKey: req.body.idempotencyKey,
      ipAddress: req.ip
    });
    successResponse(res, result.reused ? "Dispatch already synced" : "Dispatch created", result.dispatch, result.reused ? StatusCodes.OK : StatusCodes.CREATED);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.list({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      saleId: typeof req.query.saleId === "string" ? req.query.saleId : undefined,
      vehicleSearch: typeof req.query.vehicleSearch === "string" ? req.query.vehicleSearch : undefined,
      driverSearch: typeof req.query.driverSearch === "string" ? req.query.driverSearch : undefined,
      dispatchDateFrom: typeof req.query.dispatchDateFrom === "string" ? req.query.dispatchDateFrom : undefined,
      dispatchDateTo: typeof req.query.dispatchDateTo === "string" ? req.query.dispatchDateTo : undefined,
      dispatchStatus: typeof req.query.dispatchStatus === "string" ? (req.query.dispatchStatus as DispatchStatus) : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined
    });
    successResponse(res, "Dispatches fetched", rows);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.getById({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      dispatchId: String(req.params.id)
    });
    successResponse(res, "Dispatch fetched", row);
  };

  updateStatus = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.updateStatus({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      dispatchId: String(req.params.id),
      dispatchStatus: req.body.dispatchStatus,
      idempotencyKey: req.body.idempotencyKey,
      expectedStatusVersion: req.body.expectedStatusVersion,
      ipAddress: req.ip
    });
    successResponse(res, "Dispatch status updated", row);
  };
}
