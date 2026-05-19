import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { SalesLedgerService } from "../service/sales-ledger.service";

export class SalesLedgerController {
  private readonly service = new SalesLedgerService();

  listBySale = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.listBySale(req.auth!.tenantId, String(req.params.saleId));
    successResponse(res, "Sales ledger fetched", rows);
  };
}
