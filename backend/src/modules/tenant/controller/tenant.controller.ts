import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { TenantService } from "../service/tenant.service";

export class TenantController {
  private readonly tenantService = new TenantService();

  getMyTenant = async (req: Request, res: Response): Promise<void> => {
    const tenant = await this.tenantService.getMyTenant(req.auth!.tenantId);
    successResponse(res, "Tenant fetched", tenant);
  };
}