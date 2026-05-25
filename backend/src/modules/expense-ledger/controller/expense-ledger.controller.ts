import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { ExpenseLedgerService } from "../service/expense-ledger.service";

export class ExpenseLedgerController {
  private readonly service = new ExpenseLedgerService();

  list = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.list({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, ...req.query });
    successResponse(res, "Expense ledger fetched successfully", rows);
  };
}
