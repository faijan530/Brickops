import type { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { PlanUsageService } from "../service/plan-usage.service";
import { UsageAnalyticsService } from "../service/usage-analytics.service";

const param = (v: string | string[]) => Array.isArray(v) ? v[0] : v;

export class UsageController {
  private readonly plan = new PlanUsageService();
  private readonly analytics = new UsageAnalyticsService();

  myPlanUsage = async (req: Request, res: Response) => successResponse(res, "Plan usage fetched", await this.plan.current(req.auth!.tenantId));
  myUsage = async (req: Request, res: Response) => successResponse(res, "Usage fetched", await this.analytics.tenantSummary(req.auth!.tenantId, String(req.query.period ?? "30D")));
  myUsers = async (req: Request, res: Response) => successResponse(res, "User usage fetched", await this.analytics.tenantUsers(req.auth!.tenantId, String(req.query.period ?? "30D")));

  overview = async (req: Request, res: Response) => successResponse(res, "Platform usage overview fetched", await this.analytics.platformOverview(String(req.query.period ?? "30D")));
  tenants = async (req: Request, res: Response) => successResponse(res, "Platform tenant usage fetched", await this.analytics.platformTenants(String(req.query.period ?? "30D"), {
    planId: req.query.planId ? String(req.query.planId) : undefined,
    subscriptionStatus: req.query.subscriptionStatus ? String(req.query.subscriptionStatus) : undefined,
    quotaState: req.query.quotaState ? String(req.query.quotaState) : undefined,
    search: req.query.search ? String(req.query.search) : undefined
  }));
  tenant = async (req: Request, res: Response) => successResponse(res, "Tenant usage fetched", await this.analytics.platformTenant(param(req.params.tenantId), String(req.query.period ?? "30D")));
  trend = async (req: Request, res: Response) => successResponse(res, "Tenant usage trend fetched", await this.analytics.trend(param(req.params.tenantId), String(req.query.period ?? "90D")));
  users = async (req: Request, res: Response) => successResponse(res, "Tenant user usage fetched", await this.analytics.tenantUsers(param(req.params.tenantId), String(req.query.period ?? "30D")));
  activity = async (req: Request, res: Response) => successResponse(res, "Tenant activity fetched", await this.analytics.activity(param(req.params.tenantId), Number(req.query.limit ?? 50)));
  attention = async (_req: Request, res: Response) => successResponse(res, "Usage attention queue fetched", await this.analytics.attention());
  features = async (req: Request, res: Response) => successResponse(res, "Feature adoption fetched", await this.analytics.featureAdoption(String(req.query.period ?? "30D"), req.query.planId ? String(req.query.planId) : undefined));
}
