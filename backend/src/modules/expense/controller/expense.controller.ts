import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { ExpenseService } from "../service/expense.service";

export class ExpenseController {
  private readonly service = new ExpenseService();

  create = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.create({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ...req.body,
      ipAddress: req.ip
    });
    successResponse(res, result.reused ? "Expense already synced" : "Expense created successfully", result.expense, result.reused ? StatusCodes.OK : StatusCodes.CREATED);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.list({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, ...req.query });
    successResponse(res, "Expenses fetched successfully", rows);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.getById(req.auth!.tenantId, req.auth!.userId, String(req.params.id));
    successResponse(res, "Expense fetched successfully", row);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.update({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      expenseId: String(req.params.id),
      updates: req.body,
      idempotencyKey: String(req.body.idempotencyKey),
      ipAddress: req.ip
    });
    successResponse(
      res,
      req.body.status === "CANCELLED"
        ? result.reused
          ? "Expense cancellation already synced"
          : "Expense cancelled successfully"
        : result.reused
        ? "Expense update already synced"
        : "Expense updated successfully",
      result.expense
    );
  };
}
