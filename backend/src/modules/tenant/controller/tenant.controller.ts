import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { TenantService } from "../service/tenant.service";

export class TenantController {
  private readonly tenantService = new TenantService();

  getMyTenant = async (req: Request, res: Response): Promise<void> => {
    const tenant = await this.tenantService.getMyTenant(req.auth!.tenantId);
    successResponse(res, "Tenant fetched", tenant);
  };

  getMyProfile = async (req: Request, res: Response): Promise<void> => {
    const profile = await this.tenantService.getMyProfile(req.auth!.tenantId);
    successResponse(res, "Tenant profile fetched", profile);
  };

  updateMyProfile = async (req: Request, res: Response): Promise<void> => {
    const profile = await this.tenantService.updateMyProfile({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      updates: req.body,
      ipAddress: req.ip
    });
    successResponse(res, "Tenant profile updated", profile);
  };
}
