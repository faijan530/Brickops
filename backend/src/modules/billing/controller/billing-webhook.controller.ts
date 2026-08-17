import type { Request, Response } from "express";
import { AppError } from "../../../core/exceptions/app-error";
import { successResponse } from "../../../shared/utils/api-response";
import { BillingWebhookService } from "../service/billing-webhook.service";

export class BillingWebhookController {
  private readonly service = new BillingWebhookService();

  razorpay = async (req: Request, res: Response) => {
    if (!Buffer.isBuffer(req.body)) {
      throw new AppError("Webhook body must be raw bytes", 400, "BILLING_WEBHOOK_RAW_BODY_REQUIRED");
    }
    const signature = header(req, "x-razorpay-signature");
    const eventId = header(req, "x-razorpay-event-id");
    const result = await this.service.handleRazorpay(req.body, signature, eventId);
    successResponse(res, "Webhook accepted", result);
  };
}

function header(req: Request, name: string) {
  const value = req.headers[name];
  if (Array.isArray(value)) return value[0];
  return typeof value === "string" ? value : undefined;
}
