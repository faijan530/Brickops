import type { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { PlatformAdminService } from "../service/platform-admin.service";

const routeParam = (value: string | string[]): string => (Array.isArray(value) ? value[0] : value);

export class PlatformAdminController {
  private readonly service = new PlatformAdminService();
  dashboard = async (_req: Request, res: Response) => successResponse(res, "Platform dashboard fetched", await this.service.dashboard());
  tenants = async (req: Request, res: Response) => successResponse(res, "Tenants fetched", await this.service.listTenants(req.query as any));
  tenantDetail = async (req: Request, res: Response) => successResponse(res, "Tenant fetched", await this.service.tenantDetail(routeParam(req.params.tenantId)));
}
