import { Request, Response } from "express";
import { SalesLedgerType } from "@prisma/client";
import { successResponse } from "../../../shared/utils/api-response";
import { SalesLedgerService } from "../service/sales-ledger.service";

export class SalesLedgerController {
  private readonly service = new SalesLedgerService();

  listBySale = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.listBySale({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      saleId: String(req.params.saleId),
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined,
      ledgerType: typeof req.query.ledgerType === "string" ? (req.query.ledgerType as SalesLedgerType) : undefined,
      actorId: typeof req.query.actorId === "string" ? req.query.actorId : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined
    });
    successResponse(res, "Sales ledger fetched", rows);
  };
}
