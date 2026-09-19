import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { ProductionService } from "../service/production.service";

export class ProductionController {
  private readonly service = new ProductionService();

  list = async (req: Request, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 50;
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const items = await this.service.list(req.auth!.tenantId, req.auth!.userId, page, pageSize, plantId);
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
