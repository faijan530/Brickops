import type { Request, Response } from "express";
import { getRequestContext } from "../../../core/logger";
import { successResponse } from "../../../shared/utils/api-response";
import { SubscriptionAdminService } from "../service/subscription-admin.service";

const routeParam = (value: string | string[]): string => (Array.isArray(value) ? value[0] : value);

export class SubscriptionAdminController {
  private readonly service = new SubscriptionAdminService();
  private meta(req: Request) {
    return {
      actorId: req.platformAuth!.platformAdminId,
      correlationId: getRequestContext()?.requestId,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"]
    };
  }
  get = async (req: Request, res: Response) => successResponse(res, "Subscription fetched", await this.service.get(routeParam(req.params.tenantId)));
  activate = async (req: Request, res: Response) => successResponse(res, "Subscription activated", await this.service.activate(routeParam(req.params.tenantId), { ...req.body, ...this.meta(req) }));
  renew = async (req: Request, res: Response) => successResponse(res, "Subscription renewed", await this.service.renew(routeParam(req.params.tenantId), { ...req.body, ...this.meta(req) }));
  extendTrial = async (req: Request, res: Response) => successResponse(res, "Trial extended", await this.service.extendTrial(routeParam(req.params.tenantId), { ...req.body, ...this.meta(req) }));
  suspend = async (req: Request, res: Response) => successResponse(res, "Subscription suspended", await this.service.suspend(routeParam(req.params.tenantId), { ...req.body, ...this.meta(req) }));
  reactivate = async (req: Request, res: Response) => successResponse(res, "Subscription reactivated", await this.service.reactivate(routeParam(req.params.tenantId), { ...req.body, ...this.meta(req) }));
  cancel = async (req: Request, res: Response) => successResponse(res, "Subscription cancellation updated", await this.service.cancel(routeParam(req.params.tenantId), { ...req.body, ...this.meta(req) }));
}
