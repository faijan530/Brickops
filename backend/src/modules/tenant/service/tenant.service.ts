import { AppError } from "../../../core/exceptions/app-error";
import { TenantRepository } from "../repository/tenant.repository";

export class TenantService {
  private readonly tenantRepository = new TenantRepository();

  async getMyTenant(tenantId: string) {
    const tenant = await this.tenantRepository.getTenantById(tenantId);
    if (!tenant) {
      throw new AppError("Tenant not found", 404, "TENANT_NOT_FOUND");
    }

    return tenant;
  }
}