import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { ProductionService } from "../service/production.service";

export class ProductionController {
  private readonly service = new ProductionService();

  list = async (req: Request, res: Response) => {
    const items = await this.service.list(req.auth!.tenantId, req.auth!.userId, {
      page: req.query.page ? Number(req.query.page) : 1,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : 50,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      brickSizeId: typeof req.query.brickSizeId === "string" ? req.query.brickSizeId : undefined,
      recipeId: typeof req.query.recipeId === "string" ? req.query.recipeId : undefined,
      machineId: typeof req.query.machineId === "string" ? req.query.machineId : undefined,
      shiftId: typeof req.query.shiftId === "string" ? req.query.shiftId : undefined,
      legacyShift: typeof req.query.legacyShift === "string" ? req.query.legacyShift : undefined,
      supervisorUserId: typeof req.query.supervisorUserId === "string" ? req.query.supervisorUserId : undefined,
      status: req.query.status === "POSTED" || req.query.status === "REVERSED" ? req.query.status : undefined,
      hasMaterialOverride:
        req.query.hasMaterialOverride === "true"
          ? true
          : req.query.hasMaterialOverride === "false"
            ? false
            : undefined
    });
    successResponse(res, "Productions fetched", items);
  };

  findById = async (req: Request, res: Response) => {
    const row = await this.service.findById(req.auth!.tenantId, req.auth!.userId, req.params.id as string);
    successResponse(res, "Production fetched", row);
  };

  reverse = async (req: Request, res: Response) => {
    const result = await this.service.reverse({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      productionId: req.params.id as string,
      reason: req.body.reason,
      idempotencyKey: req.body.idempotencyKey,
      ipAddress: req.ip
    });
    successResponse(
      res,
      result.reused ? "Production reversal already applied" : "Production reversed",
      result
    );
  };

  getCost = async (req: Request, res: Response) => {
    const result = await this.service.getCost(
      req.auth!.tenantId,
      req.auth!.userId,
      req.params.id as string
    );
    successResponse(res, "Production direct cost fetched", result);
  };

  create = async (req: Request, res: Response) => {
    const result = await this.service.create({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ipAddress: req.ip,
      ...req.body
    });
    successResponse(res, result.reused ? "Production already synced" : "Production created", result.production, result.reused ? 200 : StatusCodes.CREATED);
  };

  previewCost = async (req: Request, res: Response) => {
    const result = await this.service.previewCost({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ...req.body
    });
    successResponse(res, "Production cost preview fetched", result);
  };
}
