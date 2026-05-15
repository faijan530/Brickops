import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { LabourService } from "../service/labour.service";

export class LabourController {
  private readonly service = new LabourService();

  list = async (req: Request, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 50;
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const contractorName = typeof req.query.contractorName === "string" ? req.query.contractorName : undefined;
    const productionId = typeof req.query.productionId === "string" ? req.query.productionId : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;

    const items = await this.service.list({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, page, pageSize, plantId, contractorName, productionId, search });
    successResponse(res, "Labour entries fetched", items);
  };

  summary = async (req: Request, res: Response) => {
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const contractorName = typeof req.query.contractorName === "string" ? req.query.contractorName : undefined;
    const productionId = typeof req.query.productionId === "string" ? req.query.productionId : undefined;
    const totals = await this.service.summary({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, plantId, contractorName, productionId });
    successResponse(res, "Labour summary fetched", totals);
  };

  create = async (req: Request, res: Response) => {
    const input = req.body;
    const result = await this.service.create({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ipAddress: req.ip,
      ...input
    });
    successResponse(res, result.reused ? "Labour entry already synced" : "Labour entry created", result.entry, result.reused ? 200 : StatusCodes.CREATED);
  };
}
