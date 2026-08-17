import type { Request, Response } from "express";
import { getRequestContext } from "../../../core/logger";
import { successResponse } from "../../../shared/utils/api-response";
import { SubscriptionPaymentService } from "../service/subscription-payment.service";

const routeParam = (value: string | string[]): string => (Array.isArray(value) ? value[0] : value);

export class SubscriptionPaymentController {
  private readonly service = new SubscriptionPaymentService();
  private meta(req: Request) {
    return {
      actorId: req.platformAuth!.platformAdminId,
      correlationId: getRequestContext()?.requestId,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"]
    };
  }
  list = async (req: Request, res: Response) => successResponse(res, "Subscription payments fetched", await this.service.list(routeParam(req.params.tenantId), req.query as any));
  record = async (req: Request, res: Response) => successResponse(res, "Subscription payment recorded", await this.service.record(routeParam(req.params.tenantId), { ...req.body, ...this.meta(req) }), 201);
  reverse = async (req: Request, res: Response) => successResponse(res, "Subscription payment reversed", await this.service.reverse(routeParam(req.params.tenantId), routeParam(req.params.paymentId), { ...req.body, ...this.meta(req) }));
}
