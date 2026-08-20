import type { Request, Response } from "express";
import { getRequestContext } from "../../../core/logger";
import { successResponse } from "../../../shared/utils/api-response";
import { SaasPlanPublicFeatureService } from "../service/saas-plan-public-feature.service";
import { SaasPlanService } from "../service/saas-plan.service";

const routeParam = (value: string | string[]): string => (Array.isArray(value) ? value[0] : value);

export class SaasPlanController {
  private readonly service = new SaasPlanService();
  private readonly publicFeatures = new SaasPlanPublicFeatureService();

  private meta(req: Request) {
    return {
      actorId: req.platformAuth!.platformAdminId,
      correlationId: getRequestContext()?.requestId,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"]
    };
  }

  list = async (req: Request, res: Response) => successResponse(res, "SaaS plans fetched", await this.service.list(req.query as any));
  create = async (req: Request, res: Response) => successResponse(res, "SaaS plan created", await this.service.create({ ...req.body, ...this.meta(req) }), 201);
  update = async (req: Request, res: Response) => successResponse(res, "SaaS plan updated", await this.service.update(routeParam(req.params.planId), { ...req.body, ...this.meta(req) }));
  getPublicFeatures = async (req: Request, res: Response) => successResponse(res, "SaaS plan public features fetched", await this.publicFeatures.get(routeParam(req.params.planId)));
  setPublicFeatures = async (req: Request, res: Response) => successResponse(res, "SaaS plan public features updated", await this.publicFeatures.replace(routeParam(req.params.planId), req.body.features, { ...req.body, ...this.meta(req) }));
  createPriceVersion = async (req: Request, res: Response) => successResponse(res, "SaaS price version created", await this.service.createPriceVersion(routeParam(req.params.planId), { ...req.body, ...this.meta(req) }), 201);
  activate = async (req: Request, res: Response) => successResponse(res, "SaaS plan activated", await this.service.setStatus(routeParam(req.params.planId), "ACTIVE", { ...req.body, ...this.meta(req) }));
  deactivate = async (req: Request, res: Response) => successResponse(res, "SaaS plan deactivated", await this.service.setStatus(routeParam(req.params.planId), "INACTIVE", { ...req.body, ...this.meta(req) }));
  delete = async (req: Request, res: Response) => successResponse(res, "SaaS plan deleted", await this.service.delete(routeParam(req.params.planId), { ...req.body, ...this.meta(req) }));
}
