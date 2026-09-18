import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { TenantService } from "../service/tenant.service";
import { TenantLogoService } from "../service/tenant-logo.service";

export class TenantController {
  private readonly tenantService = new TenantService();
  private readonly tenantLogoService = new TenantLogoService();

  getMyTenant = async (req: Request, res: Response): Promise<void> => {
    const tenant = await this.tenantService.getMyTenant(req.auth!.tenantId);
    successResponse(res, "Tenant fetched", tenant);
  };

  getMyProfile = async (req: Request, res: Response): Promise<void> => {
    const profile = await this.tenantService.getMyProfile(req.auth!.tenantId);
    successResponse(res, "Tenant profile fetched", profile);
  };

  getMyLogo = async (req: Request, res: Response): Promise<void> => {
    const logo = await this.tenantLogoService.get(req.auth!.tenantId);
    res.setHeader("Content-Type", logo.mimeType);
    res.setHeader("Content-Length", String(logo.sizeBytes));
    res.setHeader("Cache-Control", "private, max-age=300");
    res.setHeader("Content-Disposition", "inline");
    res.status(200).send(logo.bytes);
  };

  uploadMyLogo = async (req: Request, res: Response): Promise<void> => {
    const logo = await this.tenantLogoService.upload({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      mimeType: req.body.mimeType,
      dataBase64: req.body.dataBase64,
      ipAddress: req.ip
    });
    successResponse(res, "Business logo updated", logo);
  };

  removeMyLogo = async (req: Request, res: Response): Promise<void> => {
    const result = await this.tenantLogoService.remove({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      ipAddress: req.ip
    });
    successResponse(res, "Business logo removed", result);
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
