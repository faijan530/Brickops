import type { Request, Response } from "express";
import { AppError } from "../../../core/exceptions/app-error";
import { getRequestContext } from "../../../core/logger";
import { prisma } from "../../../core/prisma/client";
import { successResponse } from "../../../shared/utils/api-response";
import { PasswordRecoveryService } from "../../auth/service/password-recovery.service";
import { PlatformAdminService } from "../service/platform-admin.service";
import { PlatformLeadService } from "../service/platform-lead.service";
import { TenantBusinessResetService } from "../service/tenant-business-reset.service";
import { TenantLifecycleService } from "../service/tenant-lifecycle.service";

const routeParam = (value: string | string[]): string => (Array.isArray(value) ? value[0] : value);

export class PlatformAdminController {
  private readonly service = new PlatformAdminService();
  private readonly leadService = new PlatformLeadService();
  private readonly tenantLifecycleService = new TenantLifecycleService();
  private readonly tenantBusinessResetService = new TenantBusinessResetService();
  private readonly passwordRecoveryService = new PasswordRecoveryService();

  private meta(req: Request) {
    return {
      actorId: req.platformAuth!.platformAdminId,
      platformAdminId: req.platformAuth!.platformAdminId,
      correlationId: getRequestContext()?.requestId,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"]
    };
  }

  private async auditUnexpectedDeletionFailure(req: Request, tenantId: string, error: unknown) {
    const statusCode = error instanceof AppError ? error.statusCode : 500;
    if (statusCode < 500) return;
    const tenantExists = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { id: true } }).catch(() => null);
    if (!tenantExists) return;
    const meta = this.meta(req);
    await prisma.platformAdminAuditLog.create({
      data: {
        platformAdminId: meta.actorId,
        tenantId,
        action: "TENANT_DELETION_FAILED",
        entityType: "tenant",
        entityId: tenantId,
        newValue: { errorCode: error instanceof AppError ? error.code : "INTERNAL_ERROR" },
        reason: req.body?.reason,
        correlationId: meta.correlationId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent
      }
    }).catch(() => undefined);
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
  tenantBusinessResetPreview = async (req: Request, res: Response) => successResponse(res, "Tenant business reset preview fetched", await this.tenantBusinessResetService.preview(routeParam(req.params.tenantId)));
  tenantBusinessReset = async (req: Request, res: Response) => successResponse(res, "Tenant business data reset completed", await this.tenantBusinessResetService.reset({ tenantId: routeParam(req.params.tenantId), ...req.body }, this.meta(req)));
  suspendTenant = async (req: Request, res: Response) => successResponse(res, "Tenant suspended", await this.tenantLifecycleService.suspend(routeParam(req.params.tenantId), req.body.reason, this.meta(req)));
  reactivateTenant = async (req: Request, res: Response) => successResponse(res, "Tenant reactivated", await this.tenantLifecycleService.reactivate(routeParam(req.params.tenantId), req.body.reason, this.meta(req)));
  scheduleTenantDeletion = async (req: Request, res: Response) => successResponse(res, "Tenant deletion scheduled", await this.tenantLifecycleService.scheduleDeletion(routeParam(req.params.tenantId), req.body, this.meta(req)));
  cancelTenantDeletion = async (req: Request, res: Response) => successResponse(res, "Tenant deletion cancelled", await this.tenantLifecycleService.cancelDeletion(routeParam(req.params.tenantId), req.body.reason, this.meta(req)));
  finalizeTenantDeletion = async (req: Request, res: Response) => {
    const tenantId = routeParam(req.params.tenantId);
    try {
      successResponse(res, "Tenant permanently deleted", await this.tenantLifecycleService.finalizeDeletion(tenantId, req.body, this.meta(req)));
    } catch (error) {
      await this.auditUnexpectedDeletionFailure(req, tenantId, error);
      throw error;
    }
  };
  leads = async (req: Request, res: Response) => successResponse(res, "Enquiries fetched", await this.leadService.list(req.query as any));
  updateLeadStatus = async (req: Request, res: Response) => successResponse(res, "Enquiry status updated", await this.leadService.updateStatus(routeParam(req.params.leadId), req.body.status, { ...req.body, ...this.meta(req) }));

  passwordRecoveryRequests = async (req: Request, res: Response) =>
    successResponse(res, "Password recovery requests fetched", await this.passwordRecoveryService.listAdmin(req.query as any));
  passwordRecoveryRequest = async (req: Request, res: Response) =>
    successResponse(res, "Password recovery request fetched", await this.passwordRecoveryService.adminDetail(routeParam(req.params.requestId)));
  verifyPasswordRecovery = async (req: Request, res: Response) =>
    successResponse(res, "Password recovery identity verified", await this.passwordRecoveryService.verifyByAdmin(routeParam(req.params.requestId), req.body, this.meta(req)));
  generatePasswordRecoveryCode = async (req: Request, res: Response) =>
    successResponse(res, "Temporary recovery code generated", await this.passwordRecoveryService.generateAdminCode(routeParam(req.params.requestId), this.meta(req), req.body.expiryHours ?? 24));
  recordPasswordRecoveryShare = async (req: Request, res: Response) =>
    successResponse(res, "Recovery code share recorded", await this.passwordRecoveryService.recordManualShare(routeParam(req.params.requestId), req.body, this.meta(req)));
  rejectPasswordRecovery = async (req: Request, res: Response) =>
    successResponse(res, "Password recovery request rejected", await this.passwordRecoveryService.rejectByAdmin(routeParam(req.params.requestId), req.body.reason, this.meta(req)));
  cancelPasswordRecovery = async (req: Request, res: Response) =>
    successResponse(res, "Password recovery request cancelled", await this.passwordRecoveryService.cancelByAdmin(routeParam(req.params.requestId), req.body.reason, this.meta(req)));
}
