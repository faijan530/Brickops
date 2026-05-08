import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { TenantService } from "../service/tenant.service";
import { hashPassword } from "../../auth/utils/password";

export class TenantController {
  private readonly tenantService = new TenantService();

  createTenant = async (req: Request, res: Response): Promise<void> => {
    const passwordHash = await hashPassword(req.body.owner.password);
    const result = await this.tenantService.createTenant({
      tenant: req.body.tenant,
      owner: { ...req.body.owner, passwordHash },
      plant: req.body.plant,
      ipAddress: req.ip
    });

    successResponse(res, "Tenant created", result, StatusCodes.CREATED);
  };

  getMyTenant = async (req: Request, res: Response): Promise<void> => {
    const tenant = await this.tenantService.getMyTenant(req.auth!.tenantId);
    successResponse(res, "Tenant fetched", tenant);
  };
}