import type { Request, Response } from "express";
import { getRequestContext } from "../../../core/logger";
import { prisma } from "../../../core/prisma/client";
import { successResponse } from "../../../shared/utils/api-response";
import { PlatformAdminService } from "../service/platform-admin.service";
import { PlatformLeadService } from "../service/platform-lead.service";
import { TenantLifecycleService } from "../service/tenant-lifecycle.service";

const routeParam = (value: string | string[]): string => (Array.isArray(value) ? value[0] : value);

export class PlatformAdminController {
  private readonly service = new PlatformAdminService();
  private readonly leadService = new PlatformLeadService();
  private readonly tenantLifecycleService = new TenantLifecycleService();

  private meta(req: Request) {
    return {
      actorId: req.platformAuth!.platformAdminId,
      correlationId: getRequestContext()?.requestId,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"]
    };
  }

  dashboard = async (_req: Request, res: Response) => {
    const [base, failedReconciliations24h] = await Promise.all([
      this.service.dashboard(),
      prisma.subscriptionEvent.count({ where: { eventType: "PROVIDER_RECONCILIATION_FAILED", createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } })
    ]);
    successResponse(res, "Platform dashboard fetched", { ...base, billingHealth: { ...base.billingHealth, failedReconciliations24h } });
  };

  tenants = async (req: Request, res: Response) => successResponse(res, "Tenants fetched", await this.service.listTenants(req.query as any));
  tenantDetail = async (req: Request, res: Response) => successResponse(res, "Tenant fetched", await this.service.tenantDetail(routeParam(req.params.tenantId)));
  tenantLifecycle = async (req: Request, res: Response) => successResponse(res, "Tenant lifecycle fetched", await this.tenantLifecycleService.get(routeParam(req.params.tenantId)));
  suspendTenant = async (req: Request, res: Response) => successResponse(res, "Tenant suspended", await this.tenantLifecycleService.suspend(routeParam(req.params.tenantId), req.body.reason, this.meta(req)));
  reactivateTenant = async (req: Request, res: Response) => successResponse(res, "Tenant reactivated", await this.tenantLifecycleService.reactivate(routeParam(req.params.tenantId), req.body.reason, this.meta(req)));
  scheduleTenantDeletion = async (req: Request, res: Response) => successResponse(res, "Tenant deletion scheduled", await this.tenantLifecycleService.scheduleDeletion(routeParam(req.params.tenantId), req.body, this.meta(req)));
  cancelTenantDeletion = async (req: Request, res: Response) => successResponse(res, "Tenant deletion cancelled", await this.tenantLifecycleService.cancelDeletion(routeParam(req.params.tenantId), req.body.reason, this.meta(req)));
  finalizeTenantDeletion = async (req: Request, res: Response) => successResponse(res, "Tenant permanently deleted", await this.tenantLifecycleService.finalizeDeletion(routeParam(req.params.tenantId), req.body, this.meta(req)));
  leads = async (req: Request, res: Response) => successResponse(res, "Enquiries fetched", await this.leadService.list(req.query as any));
  updateLeadStatus = async (req: Request, res: Response) => successResponse(
    res,
    "Enquiry status updated",
    await this.leadService.updateStatus(routeParam(req.params.leadId), req.body.status, { ...req.body, ...this.meta(req) })
  );
}
