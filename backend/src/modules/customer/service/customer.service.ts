import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { CustomerRepository } from "../repository/customer.repository";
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

export class CustomerService {
  private readonly repo = new CustomerRepository();
  private readonly auditRepository = new AuditRepository();

  async create(input: { tenantId: string; userId: string; name: string; mobile?: string; gstin?: string; address?: string; district?: string; state?: string; ipAddress?: string }) {
    try {
      const row = await this.repo.create(input.tenantId, { name: input.name, mobile: input.mobile, gstin: input.gstin, address: input.address, district: input.district, state: input.state });
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "MASTER_CREATED", entityType: "customer", entityId: row.id, newValue: row, ipAddress: input.ipAddress });
      return row;
    } catch (error) {
      const duplicateField = duplicateFieldFromPrisma(error);
      if (duplicateField === "mobile") throw new AppError("Customer mobile number already exists", 409, "CUSTOMER_DUPLICATE_MOBILE");
      if (duplicateField === "gstin") throw new AppError("Customer GSTIN already exists", 409, "CUSTOMER_DUPLICATE_GSTIN");
      throw error;
    }
  }

  list(tenantId: string) { return this.repo.list(tenantId); }

  async update(input: { tenantId: string; userId: string; id: string; updates: Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; district: string | null; state: string | null; status: "ACTIVE" | "INACTIVE" }>; ipAddress?: string }) {
    const old = await this.repo.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
    try {
      const result = await this.repo.update(input.tenantId, input.id, input.updates);
      if (!result.count) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: input.updates.status === "INACTIVE" ? "MASTER_DISABLED" : "MASTER_UPDATED", entityType: "customer", entityId: input.id, oldValue: old, newValue: input.updates, ipAddress: input.ipAddress });
    } catch (error) {
      const duplicateField = duplicateFieldFromPrisma(error);
      if (duplicateField === "mobile") throw new AppError("Customer mobile number already exists", 409, "CUSTOMER_DUPLICATE_MOBILE");
      if (duplicateField === "gstin") throw new AppError("Customer GSTIN already exists", 409, "CUSTOMER_DUPLICATE_GSTIN");
      throw error;
    }
  }

  async remove(input: { tenantId: string; userId: string; id: string; ipAddress?: string }) {
    const old = await this.repo.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
    const result = await this.repo.softDelete(input.tenantId, input.id);
    if (!result.count) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
    await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "MASTER_DELETED", entityType: "customer", entityId: input.id, oldValue: old, ipAddress: input.ipAddress });
  }
}
