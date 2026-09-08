import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { DashboardService } from "../service/dashboard.service";
import { DashboardProfitabilityService } from "../service/dashboard-profitability.service";
import type { DashboardPeriod } from "../utils/dashboard-period";

export class DashboardController {
  private readonly service = new DashboardService();
  private readonly profitabilityService = new DashboardProfitabilityService();

  summary = async (req: Request, res: Response) => {
    const data = await this.service.summary({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      ipAddress: req.ip
    });
    successResponse(res, "Dashboard summary fetched", data);
  };

  alerts = async (req: Request, res: Response) => {
    const data = await this.service.alerts({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      unresolvedOnly: typeof req.query.unresolvedOnly === "string" ? req.query.unresolvedOnly === "true" : undefined
    });
    successResponse(res, "Dashboard alerts fetched", data);
  };

  private analyticsInput(req: Request) {
    return {
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      period: typeof req.query.period === "string" ? (req.query.period as DashboardPeriod) : undefined,
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : undefined,
      ipAddress: req.ip
    };
  }

  overview = async (req: Request, res: Response) => {
    const data = await this.service.overview(this.analyticsInput(req));
    successResponse(res, "Dashboard overview fetched", data);
  };

  trends = async (req: Request, res: Response) => {
    const data = await this.service.trends(this.analyticsInput(req));
    successResponse(res, "Dashboard trends fetched", data);
  };

  actionItems = async (req: Request, res: Response) => {
    const data = await this.service.actionItems(this.analyticsInput(req));
    successResponse(res, "Dashboard action items fetched", data);
  };

  plantComparison = async (req: Request, res: Response) => {
    const data = await this.service.plantComparison(this.analyticsInput(req));
    successResponse(res, "Dashboard plant comparison fetched", data);
  };

  profitability = async (req: Request, res: Response) => {
    const data = await this.profitabilityService.get(this.analyticsInput(req));
    successResponse(res, "Dashboard profitability fetched", data);
  };
}
