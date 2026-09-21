import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { CustomerPaymentService } from "../service/customer-payment.service";
import { CustomerPaymentReceiptService } from "../service/customer-payment-receipt.service";

export class CustomerPaymentController {
  private readonly service = new CustomerPaymentService();
  private readonly receiptService = new CustomerPaymentReceiptService();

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
      customerId: req.body.customerId,
      amount: req.body.amount,
      paymentMethod: req.body.paymentMethod,
      paymentDate: req.body.paymentDate,
      notes: req.body.notes,
      idempotencyKey: req.body.idempotencyKey,
      ipAddress: req.ip,
      cashierId: req.body.cashierId,
      purpose: req.body.purpose
    });

    successResponse(res, result.reused ? "Customer payment already synced" : "Customer payment created", result.payment, result.reused ? 200 : StatusCodes.CREATED);
  };

  reverse = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.reverse({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      customerId: req.body.customerId,
      paymentId: String(req.params.paymentId),
      reason: req.body.reason,
      ipAddress: req.ip
    });

    successResponse(res, "Customer payment reversed", result);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.list({
      tenantId: req.auth!.tenantId,
      page: this.toNumber(req.query.page),
      pageSize: this.toNumber(req.query.pageSize),
      customerId: typeof req.query.customerId === "string" ? req.query.customerId : undefined,
      paymentMethod: typeof req.query.paymentMethod === "string" ? (req.query.paymentMethod as "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE") : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined
    });
    successResponse(res, "Customer payments fetched", data);
  };

  getReceipt = async (req: Request, res: Response): Promise<void> => {
    const data = await this.receiptService.getReceipt(
      req.auth!.tenantId,
      req.auth!.userId,
      String(req.params.paymentId)
    );
    successResponse(res, "Customer payment receipt fetched", data);
  };

  getReceiptPdf = async (req: Request, res: Response): Promise<void> => {
    const result = await this.receiptService.getReceiptPdf(
      req.auth!.tenantId,
      req.auth!.userId,
      String(req.params.paymentId)
    );
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=${result.receiptNumber}.pdf`);
    res.status(200).send(result.pdf);
  };
}
