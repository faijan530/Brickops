import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { TenantRepository } from "../repository/tenant.repository";

export class TenantService {
  private readonly tenantRepository = new TenantRepository();
  private readonly auditRepository = new AuditRepository();

  async getMyTenant(tenantId: string) {
    const tenant = await this.tenantRepository.getTenantById(tenantId);
    if (!tenant) {
      throw new AppError("Tenant not found", 404, "TENANT_NOT_FOUND");
    }

    return tenant;
  }

  async createTenant(payload: {
    tenant: { name: string; businessType: string; gstin?: string; mobile: string; email: string };
    owner: { fullName: string; mobile: string; email: string; passwordHash: string };
    plant: { name: string; address: string; state: string; district: string };
    ipAddress?: string;
  }) {
    const created = await this.tenantRepository.createTenantWithOwnerAndPlant(payload);

    await this.auditRepository.createLog({
      tenantId: created.tenant.id,
      userId: created.user.id,
      action: "TENANT_CREATED",
      entityType: "tenant",
      entityId: created.tenant.id,
      ipAddress: payload.ipAddress,
      newValue: created.tenant
    });

    return created;
  }
}