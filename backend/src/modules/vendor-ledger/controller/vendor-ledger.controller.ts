import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { VendorLedgerService } from "../service/vendor-ledger.service";

export class VendorLedgerController {
  private readonly service = new VendorLedgerService();
  private toNumber = (value: unknown): number | undefined => {
    if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
    if (typeof value === "string") {
      const n = Number(value);
      return Number.isFinite(n) ? n : undefined;
    }
    return undefined;
  };

  listByVendor = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.listByVendor({
      tenantId: req.auth!.tenantId,
      vendorId: String(req.params.vendorId),
      page: this.toNumber(req.query.page),
      pageSize: this.toNumber(req.query.pageSize),
      entryType:
        typeof req.query.entryType === "string"
          ? (req.query.entryType as "PURCHASE" | "PAYMENT" | "ADJUSTMENT" | "OPENING_BALANCE" | "ADVANCE_APPLIED" | "ADVANCE_REVERSAL")
          : undefined,
      referenceType:
        typeof req.query.referenceType === "string"
          ? (req.query.referenceType as "PURCHASE" | "ADJUSTMENT" | "PRODUCTION" | "PAYMENT" | "OPENING_BALANCE" | "ADVANCE_SETTLEMENT")
          : undefined,
      referenceId: typeof req.query.referenceId === "string" ? req.query.referenceId : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined
    });
    successResponse(res, "Vendor ledger fetched", rows);
  };

  createAdjustment = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.createAdjustment({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      vendorId: req.body.vendorId,
      direction: req.body.direction,
      amount: req.body.amount,
      adjustmentDate: req.body.adjustmentDate,
      notes: req.body.notes,
      idempotencyKey: req.body.idempotencyKey,
      ipAddress: req.ip
    });

    successResponse(res, result.reused ? "Vendor adjustment already synced" : "Vendor adjustment created", result.ledger, result.reused ? 200 : StatusCodes.CREATED);
  };
}
