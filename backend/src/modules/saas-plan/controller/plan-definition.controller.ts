import type { Request, Response } from "express";
import { AppError } from "../../../core/exceptions/app-error";
import { getRequestContext } from "../../../core/logger";
import { successResponse } from "../../../shared/utils/api-response";
import { PlanDefinitionService } from "../service/plan-definition.service";

const param = (v: string | string[]) => Array.isArray(v) ? v[0] : v;

export class PlanDefinitionController {
  private readonly service = new PlanDefinitionService();

  private meta(req: Request) {
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    if (reason.length < 3) {
      throw new AppError("A reason is required for plan changes", 422, "PLAN_CHANGE_REASON_REQUIRED", {
        userMessage: "Enter a short reason for this plan change so it can be audited."
      });
    }
    return {
      actorId: req.platformAuth!.platformAdminId,
      reason,
      confirmActiveSubscribers: req.body?.confirmActiveSubscribers === true,
      correlationId: getRequestContext()?.requestId,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"]
    };
  }

  getEntitlements = async (req: Request, res: Response) => successResponse(res, "Plan entitlements fetched", await this.service.entitlements(param(req.params.planId)));

  putEntitlements = async (req: Request, res: Response) => {
    if (!req.body?.features || Array.isArray(req.body.features) || typeof req.body.features !== "object") {
      throw new AppError("features must be an object", 422, "PLAN_FEATURES_INVALID");
    }
    successResponse(res, "Plan entitlements updated", await this.service.replaceEntitlements(param(req.params.planId), req.body.features, this.meta(req)));
  };

  getQuotas = async (req: Request, res: Response) => successResponse(res, "Plan quotas fetched", await this.service.quotas(param(req.params.planId)));

  putQuotas = async (req: Request, res: Response) => {
    if (!Array.isArray(req.body?.quotas)) throw new AppError("quotas must be an array", 422, "PLAN_QUOTAS_INVALID");
    successResponse(res, "Plan quotas updated", await this.service.replaceQuotas(param(req.params.planId), req.body.quotas, this.meta(req)));
  };

  preview = async (req: Request, res: Response) => successResponse(res, "Plan public preview fetched", await this.service.publicPreview(param(req.params.planId)));
  validatePublish = async (req: Request, res: Response) => successResponse(res, "Plan publish validation complete", await this.service.publishValidation(param(req.params.planId)));
  runtime = async (_req: Request, res: Response) => successResponse(res, "Plan usage runtime fetched", await this.service.runtime());

  updateRuntime = async (req: Request, res: Response) => {
    const fields = ["meteringEnabled", "periodQuotaEnforcementEnabled", "analyticsEnabled", "tenantUsagePageEnabled"] as const;
    const supplied = fields.filter((field) => req.body?.[field] !== undefined);
    if (!supplied.length || supplied.some((field) => typeof req.body[field] !== "boolean")) {
      throw new AppError("At least one valid runtime switch is required", 422, "PLAN_USAGE_RUNTIME_INVALID");
    }
    successResponse(res, "Plan usage runtime updated", await this.service.updateRuntime({ ...req.body, ...this.meta(req) }));
  };
}
