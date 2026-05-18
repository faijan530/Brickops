import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { CustomerLedgerService } from "../service/customer-ledger.service";

export class CustomerLedgerController {
  private readonly service = new CustomerLedgerService();
  private toNumber = (value: unknown): number | undefined => {
    if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
    if (typeof value === "string") {
      const n = Number(value);
      return Number.isFinite(n) ? n : undefined;
    }
    return undefined;
  };

  listByCustomer = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.listByCustomer({
      tenantId: req.auth!.tenantId,
      customerId: String(req.params.customerId),
      page: this.toNumber(req.query.page),
      pageSize: this.toNumber(req.query.pageSize),
      entryType: typeof req.query.entryType === "string" ? (req.query.entryType as "SALE" | "PAYMENT" | "ADJUSTMENT") : undefined,
      referenceType: typeof req.query.referenceType === "string" ? (req.query.referenceType as "SALE" | "ADJUSTMENT" | "PAYMENT") : undefined,
      referenceId: typeof req.query.referenceId === "string" ? req.query.referenceId : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined
    });

    successResponse(res, "Customer ledger fetched", rows);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const row = await this.service.getById({
      tenantId: req.auth!.tenantId,
      customerId: String(req.params.customerId),
      ledgerId: String(req.params.ledgerId)
    });
    successResponse(res, "Customer ledger detail fetched", row);
  };

  createAdjustment = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.createAdjustment({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      customerId: req.body.customerId,
      direction: req.body.direction,
      amount: req.body.amount,
      adjustmentDate: req.body.adjustmentDate,
      notes: req.body.notes,
      idempotencyKey: req.body.idempotencyKey,
      ipAddress: req.ip
    });

    successResponse(res, result.reused ? "Customer adjustment already synced" : "Customer adjustment created", result.ledger, result.reused ? 200 : StatusCodes.CREATED);
  };

  createSale = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.createSale({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      customerId: req.body.customerId,
      totalAmount: req.body.totalAmount,
      receivedAmount: req.body.receivedAmount,
      paymentMethod: req.body.paymentMethod,
      saleDate: req.body.saleDate,
      notes: req.body.notes,
      idempotencyKey: req.body.idempotencyKey,
      ipAddress: req.ip
    });

    successResponse(res, result.reused ? "Customer sale already synced" : "Customer sale created", { saleLedger: result.saleLedger, payment: result.payment }, result.reused ? 200 : StatusCodes.CREATED);
  };
}
