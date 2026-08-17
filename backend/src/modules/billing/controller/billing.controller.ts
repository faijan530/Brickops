import type { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { BillingService } from "../service/billing.service";

export class BillingController {
  private readonly service = new BillingService();

  getBillingAccount = async (req: Request, res: Response) => {
    successResponse(res, "Billing account fetched", await this.service.getBillingAccount(req.auth!.tenantId));
  };

  updateBillingAccount = async (req: Request, res: Response) => {
    successResponse(res, "Billing account updated", await this.service.updateBillingAccount(req.auth!.tenantId, req.body));
  };

  createCheckout = async (req: Request, res: Response) => {
    successResponse(res, "Checkout created", await this.service.createCheckout(req.auth!.tenantId, req.body), 201);
  };

  getCheckout = async (req: Request, res: Response) => {
    successResponse(res, "Checkout fetched", await this.service.getCheckout(req.auth!.tenantId, String(req.params.checkoutId)));
  };

  confirmCheckout = async (req: Request, res: Response) => {
    successResponse(
      res,
      "Checkout confirmed",
      await this.service.confirmCheckout(req.auth!.tenantId, String(req.params.checkoutId), req.body)
    );
  };

  listInvoices = async (req: Request, res: Response) => {
    successResponse(res, "Subscription invoices fetched", await this.service.listInvoices(req.auth!.tenantId));
  };

  getInvoice = async (req: Request, res: Response) => {
    successResponse(res, "Subscription invoice fetched", await this.service.getInvoice(req.auth!.tenantId, String(req.params.invoiceId)));
  };

  listPayments = async (req: Request, res: Response) => {
    successResponse(res, "Subscription payments fetched", await this.service.listPayments(req.auth!.tenantId));
  };

  getReceipt = async (req: Request, res: Response) => {
    successResponse(res, "Payment receipt fetched", await this.service.getReceipt(req.auth!.tenantId, String(req.params.receiptId)));
  };
}
