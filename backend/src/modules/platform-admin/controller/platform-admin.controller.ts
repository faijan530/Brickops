import type { Request, Response } from "express";
import { prisma } from "../../../core/prisma/client";
import { successResponse } from "../../../shared/utils/api-response";
import { PlatformAdminService } from "../service/platform-admin.service";

const routeParam = (value: string | string[]): string => (Array.isArray(value) ? value[0] : value);

export class PlatformAdminController {
  private readonly service = new PlatformAdminService();
  dashboard = async (_req: Request, res: Response) => {
    const [base, failedReconciliations24h] = await Promise.all([
      this.service.dashboard(),
      prisma.subscriptionEvent.count({ where: { eventType: "PROVIDER_RECONCILIATION_FAILED", createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } })
    ]);
    successResponse(res, "Platform dashboard fetched", { ...base, billingHealth: { ...base.billingHealth, failedReconciliations24h } });
  };
  tenants = async (req: Request, res: Response) => successResponse(res, "Tenants fetched", await this.service.listTenants(req.query as any));
  tenantDetail = async (req: Request, res: Response) => successResponse(res, "Tenant fetched", await this.service.tenantDetail(routeParam(req.params.tenantId)));
}
