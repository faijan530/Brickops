import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import {
  TenantRepository,
  type TenantProfileUpdateInput
} from "../repository/tenant.repository";
import { TenantLogoService } from "./tenant-logo.service";

export class TenantService {
  private readonly tenantRepository = new TenantRepository();
  private readonly auditRepository = new AuditRepository();
  private readonly tenantLogoService = new TenantLogoService();

  async getMyTenant(tenantId: string) {
    const [tenant, owner] = await Promise.all([
      this.tenantRepository.getTenantById(tenantId),
      this.tenantRepository.getOwnerSummary(tenantId)
    ]);
    if (!tenant) {
      throw new AppError("Tenant not found", 404, "TENANT_NOT_FOUND");
    }

    return { ...tenant, owner };
  }

  async getMyProfile(tenantId: string) {
    const profile = await this.tenantRepository.getTenantProfile(tenantId);
    if (!profile) {
      throw new AppError("Tenant not found", 404, "TENANT_NOT_FOUND");
    }
    const logo = await this.tenantLogoService.status(tenantId);
    return { ...profile, logo };
  }

  async updateMyProfile(input: {
    tenantId: string;
    userId: string;
    roleName?: string;
    updates: TenantProfileUpdateInput;
    ipAddress?: string;
  }) {
    if (input.roleName !== "Owner") {
      throw new AppError(
        "Only the account Owner can update the business profile",
        403,
        "TENANT_PROFILE_FORBIDDEN"
      );
    }

    const before = await this.tenantRepository.getTenantProfile(input.tenantId);
    if (!before) {
      throw new AppError("Tenant not found", 404, "TENANT_NOT_FOUND");
    }

    const updated = await this.tenantRepository.updateTenantProfile(input.tenantId, input.updates);
    const changedKeys = Object.keys(input.updates) as Array<keyof TenantProfileUpdateInput>;
    const oldValue = Object.fromEntries(changedKeys.map((key) => [key, before[key]]));
    const newValue = Object.fromEntries(changedKeys.map((key) => [key, updated[key]]));

    await this.auditRepository.createLog({
      tenantId: input.tenantId,
      userId: input.userId,
      action: "TENANT_PROFILE_UPDATED",
      entityType: "tenant",
      entityId: input.tenantId,
      oldValue,
      newValue,
      ipAddress: input.ipAddress
    });

    const logo = await this.tenantLogoService.status(input.tenantId);
    return { ...updated, logo };
  }
}
