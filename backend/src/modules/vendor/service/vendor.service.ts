import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { VendorRepository } from "../repository/vendor.repository";
import { Prisma } from "@prisma/client";

const duplicateFieldFromPrisma = (error: unknown): string | null => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    const target = error.meta?.target;
    if (Array.isArray(target)) {
      if (target.includes("mobile")) return "mobile";
      if (target.includes("gstin")) return "gstin";
    }
  }
  return null;
};

export class VendorService {
  private readonly repo = new VendorRepository();
  private readonly auditRepository = new AuditRepository();

  async create(input: {
    tenantId: string;
    userId: string;
    name: string;
    mobile?: string;
    gstin?: string;
    address?: string;
    district?: string;
    state?: string;
    notes?: string;
    ipAddress?: string;
    openingBalance?: {
      amount: number;
      balanceType: "WE_OWE" | "ADVANCE";
      asOfDate?: string;
      remarks?: string;
    };
  }) {
    try {
      const row = await this.repo.create(input.tenantId, input.userId, {
        name: input.name,
        mobile: input.mobile,
        gstin: input.gstin,
        address: input.address,
        district: input.district,
        state: input.state,
        notes: input.notes,
        openingBalance: input.openingBalance
      });
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "VENDOR_CREATED", entityType: "vendor", entityId: row.id, newValue: row, ipAddress: input.ipAddress });
      return row;
    } catch (error) {
      const duplicateField = duplicateFieldFromPrisma(error);
      if (duplicateField === "mobile") throw new AppError("Vendor mobile number already exists", 409, "VENDOR_DUPLICATE_MOBILE");
      if (duplicateField === "gstin") throw new AppError("Vendor GSTIN already exists", 409, "VENDOR_DUPLICATE_GSTIN");
      throw error;
    }
  }

  list(tenantId: string, query?: { search?: string; status?: "ACTIVE" | "INACTIVE" | "ALL"; page?: number; pageSize?: number }) { return this.repo.list(tenantId, query); }

  async getById(tenantId: string, id: string) {
    const row = await this.repo.findById(tenantId, id);
    if (!row) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
    return row;
  }

  async update(input: { tenantId: string; userId: string; id: string; updates: Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; district: string | null; state: string | null; notes: string | null; status: "ACTIVE" | "INACTIVE" }>; ipAddress?: string }) {
    const old = await this.repo.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
    try {
      const result = await this.repo.update(input.tenantId, input.id, input.updates);
      if (!result.count) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: input.updates.status === "INACTIVE" ? "VENDOR_DISABLED" : "VENDOR_UPDATED", entityType: "vendor", entityId: input.id, oldValue: old, newValue: input.updates, ipAddress: input.ipAddress });
    } catch (error) {
      const duplicateField = duplicateFieldFromPrisma(error);
      if (duplicateField === "mobile") throw new AppError("Vendor mobile number already exists", 409, "VENDOR_DUPLICATE_MOBILE");
      if (duplicateField === "gstin") throw new AppError("Vendor GSTIN already exists", 409, "VENDOR_DUPLICATE_GSTIN");
      throw error;
    }
  }

  async remove(input: { tenantId: string; userId: string; id: string; ipAddress?: string }) {
    const old = await this.repo.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
    const result = await this.repo.softDelete(input.tenantId, input.id);
    if (!result.count) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
    await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "VENDOR_DISABLED", entityType: "vendor", entityId: input.id, oldValue: old, ipAddress: input.ipAddress });
  }
}
