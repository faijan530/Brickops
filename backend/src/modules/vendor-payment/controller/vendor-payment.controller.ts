import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { VendorPaymentService } from "../service/vendor-payment.service";

export class VendorPaymentController {
  private readonly service = new VendorPaymentService();
  private toNumber = (value: unknown): number | undefined => {
    if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
    if (typeof value === "string") {
      const n = Number(value);
      return Number.isFinite(n) ? n : undefined;
    }
    return undefined;
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.create({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      vendorId: req.body.vendorId,
      amount: req.body.amount,
      paymentMethod: req.body.paymentMethod,
      paymentDate: req.body.paymentDate,
      notes: req.body.notes,
      idempotencyKey: req.body.idempotencyKey,
      ipAddress: req.ip,
      cashierId: req.body.cashierId,
      plantId: req.body.plantId,
      purpose: req.body.purpose
    });

    successResponse(res, result.reused ? "Vendor payment already synced" : "Vendor payment created", result.payment, result.reused ? 200 : StatusCodes.CREATED);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const rows = await this.service.list(
      req.auth!.tenantId,
      this.toNumber(req.query.page),
      this.toNumber(req.query.pageSize),
      typeof req.query.vendorId === "string" ? req.query.vendorId : undefined
    );
    successResponse(res, "Vendor payments fetched", rows);
  };

  reverse = async (req: Request, res: Response): Promise<void> => {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const reason = typeof req.body.reason === "string" ? req.body.reason : "";
    await this.service.reverse({
      tenantId: req.auth!.tenantId,
      paymentId: id,
      userId: req.auth!.userId,
      reason,
      ipAddress: req.ip
    });
    successResponse(res, "Vendor payment reversed successfully", {});
  };
}

