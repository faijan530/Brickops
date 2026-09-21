import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { CashierService } from "../service/cashier.service";

export class CashierController {
  private readonly service = new CashierService();

  private toNumber = (value: unknown): number | undefined => {
    if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
    if (typeof value === "string") {
      const n = Number(value);
      return Number.isFinite(n) ? n : undefined;
    }
    return undefined;
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const cashier = await this.service.create(req.auth!.tenantId, req.auth!.userId, {
      userId: req.body.userId,
      plantId: req.body.plantId,
      openingBalance: req.body.openingBalance,
      isActive: req.body.isActive,
      ipAddress: req.ip
    });

    successResponse(res, "Cashier created successfully", cashier, StatusCodes.CREATED);
  };

  listUsers = async (req: Request, res: Response): Promise<void> => {
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const users = await this.service.listUsers(req.auth!.tenantId, req.auth!.userId, plantId);
    successResponse(res, "Users fetched successfully", users);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const cashier = await this.service.update(req.auth!.tenantId, req.auth!.userId, String(req.params.id), {
      isActive: req.body.isActive,
      ipAddress: req.ip
    });

    successResponse(res, "Cashier updated successfully", cashier);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const plantId = typeof req.query.plantId === "string" ? req.query.plantId : undefined;
    const cashiers = await this.service.list(req.auth!.tenantId, req.auth!.userId, plantId);
    successResponse(res, "Cashiers fetched successfully", cashiers);
  };

  getSummary = async (req: Request, res: Response): Promise<void> => {
    const summary = await this.service.getSummary(req.auth!.tenantId, req.auth!.userId, String(req.params.id));
    successResponse(res, "Cashier summary fetched successfully", summary);
  };

  getLedger = async (req: Request, res: Response): Promise<void> => {
    const page = this.toNumber(req.query.page);
    const pageSize = this.toNumber(req.query.pageSize);
    const transactionType = typeof req.query.transactionType === "string" ? (req.query.transactionType as any) : undefined;
    const dateFrom = typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined;
    const dateTo = typeof req.query.dateTo === "string" ? req.query.dateTo : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;

    const data = await this.service.getLedger(req.auth!.tenantId, req.auth!.userId, String(req.params.id), {
      page,
      pageSize,
      transactionType,
      dateFrom,
      dateTo,
      search
    });

    successResponse(res, "Cashier ledger history fetched successfully", data);
  };

  addFunds = async (req: Request, res: Response): Promise<void> => {
    const funding = await this.service.addFunds(
      req.auth!.tenantId,
      req.auth!.userId,
      String(req.params.id),
      {
        sourceType: req.body.sourceType,
        sourceName: req.body.sourceName,
        amount: req.body.amount,
        transactionDate: req.body.transactionDate,
        referenceNumber: req.body.referenceNumber,
        remarks: req.body.remarks,
        idempotencyKey: req.body.idempotencyKey,
        ipAddress: req.ip
      }
    );

    successResponse(
      res,
      funding.duplicate ? "Cashier funds request already recorded" : "Funds added to cashier successfully",
      funding,
      funding.duplicate ? StatusCodes.OK : StatusCodes.CREATED
    );
  };

  recordHandover = async (req: Request, res: Response): Promise<void> => {
    const handover = await this.service.recordHandover(req.auth!.tenantId, req.auth!.userId, {
      cashierId: req.body.cashierId,
      amount: req.body.amount,
      receivedByUserId: req.body.receivedByUserId,
      handoverDate: req.body.handoverDate,
      remarks: req.body.remarks,
      ipAddress: req.ip
    });

    successResponse(res, "Cash handover recorded successfully", handover, StatusCodes.CREATED);
  };
}
