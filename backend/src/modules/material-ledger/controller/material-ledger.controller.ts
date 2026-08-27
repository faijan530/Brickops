import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { MaterialLedgerService } from "../service/material-ledger.service";
import type { MaterialLedgerTypeFilter } from "../repository/material-ledger.repository";

export class MaterialLedgerController {
  private readonly service = new MaterialLedgerService();

  list = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.list({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      materialId: typeof req.query.materialId === "string" ? req.query.materialId : undefined,
      ledgerType: typeof req.query.ledgerType === "string" ? (req.query.ledgerType as MaterialLedgerTypeFilter) : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined
    });
    successResponse(res, "Material ledger fetched", rows);
  };
}
