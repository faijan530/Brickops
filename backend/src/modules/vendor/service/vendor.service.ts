import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { VendorRepository } from "../repository/vendor.repository";

export class VendorService {
  private readonly repo = new VendorRepository();
  private readonly auditRepository = new AuditRepository();

  async create(input: { tenantId: string; userId: string; name: string; mobile?: string; gstin?: string; address?: string; ipAddress?: string }) {
    try {
      const row = await this.repo.create(input.tenantId, { name: input.name, mobile: input.mobile, gstin: input.gstin, address: input.address });
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "MASTER_CREATED", entityType: "vendor", entityId: row.id, newValue: row, ipAddress: input.ipAddress });
      return row;
    } catch (error) {
      if (error instanceof Error && error.message.includes("mobile")) throw new AppError("Vendor mobile already exists", 409, "VENDOR_DUPLICATE_MOBILE");
      if (error instanceof Error && error.message.includes("gstin")) throw new AppError("Vendor GSTIN already exists", 409, "VENDOR_DUPLICATE_GSTIN");
      throw error;
    }
  }

  list(tenantId: string) { return this.repo.list(tenantId); }

  async update(input: { tenantId: string; userId: string; id: string; updates: Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; status: "ACTIVE" | "INACTIVE" }>; ipAddress?: string }) {
    const old = await this.repo.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
    try {
      const result = await this.repo.update(input.tenantId, input.id, input.updates);
      if (!result.count) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: input.updates.status === "INACTIVE" ? "MASTER_DISABLED" : "MASTER_UPDATED", entityType: "vendor", entityId: input.id, oldValue: old, newValue: input.updates, ipAddress: input.ipAddress });
    } catch (error) {
      if (error instanceof Error && error.message.includes("mobile")) throw new AppError("Vendor mobile already exists", 409, "VENDOR_DUPLICATE_MOBILE");
      if (error instanceof Error && error.message.includes("gstin")) throw new AppError("Vendor GSTIN already exists", 409, "VENDOR_DUPLICATE_GSTIN");
      throw error;
    }
  }

  async remove(input: { tenantId: string; userId: string; id: string; ipAddress?: string }) {
    const old = await this.repo.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
    const result = await this.repo.softDelete(input.tenantId, input.id);
    if (!result.count) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
    await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "MASTER_DELETED", entityType: "vendor", entityId: input.id, oldValue: old, ipAddress: input.ipAddress });
  }
}
