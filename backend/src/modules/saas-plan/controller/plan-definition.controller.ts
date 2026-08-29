import type { Request, Response } from "express";
import { getRequestContext } from "../../../core/logger";
import { successResponse } from "../../../shared/utils/api-response";
import { PlanDefinitionService } from "../service/plan-definition.service";

const param = (v: string | string[]) => Array.isArray(v) ? v[0] : v;

export class PlanDefinitionController {
  private readonly service = new PlanDefinitionService();
  private meta(req: Request) {
    return {
      actorId: req.platformAuth!.platformAdminId,
      reason: String(req.body?.reason ?? "P2C-11 plan configuration"),
      confirmActiveSubscribers: req.body?.confirmActiveSubscribers === true,
      correlationId: getRequestContext()?.requestId,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"]
    };
  }
  getEntitlements = async (req: Request, res: Response) => successResponse(res, "Plan entitlements fetched", await this.service.entitlements(param(req.params.planId)));
  putEntitlements = async (req: Request, res: Response) => successResponse(res, "Plan entitlements updated", await this.service.replaceEntitlements(param(req.params.planId), req.body.features, this.meta(req)));
  getQuotas = async (req: Request, res: Response) => successResponse(res, "Plan quotas fetched", await this.service.quotas(param(req.params.planId)));
  putQuotas = async (req: Request, res: Response) => successResponse(res, "Plan quotas updated", await this.service.replaceQuotas(param(req.params.planId), req.body.quotas, this.meta(req)));
  preview = async (req: Request, res: Response) => successResponse(res, "Plan public preview fetched", await this.service.publicPreview(param(req.params.planId)));
  validatePublish = async (req: Request, res: Response) => successResponse(res, "Plan publish validation complete", await this.service.publishValidation(param(req.params.planId)));
  runtime = async (_req: Request, res: Response) => successResponse(res, "Plan usage runtime fetched", await this.service.runtime());
  updateRuntime = async (req: Request, res: Response) => successResponse(res, "Plan usage runtime updated", await this.service.updateRuntime({ ...req.body, ...this.meta(req) }));
}
