import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { ProductionLedgerService } from "../service/production-ledger.service";
import { ProductionLedgerType } from "@prisma/client";

export class ProductionLedgerController {
  private readonly service = new ProductionLedgerService();

  list = async (req: Request, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 50;
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const brickSizeId = typeof req.query.brickSizeId === "string" ? req.query.brickSizeId : undefined;
    const ledgerType = typeof req.query.ledgerType === "string" ? (req.query.ledgerType as ProductionLedgerType) : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;

    const items = await this.service.list({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, page, pageSize, plantId, brickSizeId, ledgerType, search });
    successResponse(res, "Production ledger fetched", items);
  };

  createAdjustment = async (req: Request, res: Response) => {
    const result = await this.service.createAdjustment({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ipAddress: req.ip,
      ...req.body
    });
    successResponse(
      res,
      result.reused ? "Finished goods adjustment already synced" : "Finished goods adjustment created",
      { adjustment: result.adjustment, ledger: result.ledger },
      result.reused ? 200 : StatusCodes.CREATED
    );
  };
}
