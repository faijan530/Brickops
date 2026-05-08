import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { UnitRepository } from "../repository/unit.repository";

export class UnitService {
  private readonly unitRepository = new UnitRepository();
  private readonly auditRepository = new AuditRepository();

  async create(input: { tenantId: string; userId: string; name: string; code: string; ipAddress?: string }) {
    try {
      const unit = await this.unitRepository.create(input.tenantId, { name: input.name, code: input.code.toUpperCase() });
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "MASTER_CREATED", entityType: "unit", entityId: unit.id, newValue: unit, ipAddress: input.ipAddress });
      return unit;
    } catch (error) {
      if (error instanceof Error && (error.message.includes("tenantId_name") || error.message.includes("tenantId_code"))) {
        throw new AppError("Unit already exists", 409, "UNIT_DUPLICATE");
      }
      throw error;
    }
  }

  list(tenantId: string) { return this.unitRepository.list(tenantId); }

  async update(input: { tenantId: string; userId: string; id: string; updates: Partial<{ name: string; code: string; status: "ACTIVE" | "INACTIVE" }>; ipAddress?: string }) {
    const old = await this.unitRepository.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Unit not found", 404, "UNIT_NOT_FOUND");

    const updates = { ...input.updates, code: input.updates.code?.toUpperCase() };
    try {
      const result = await this.unitRepository.update(input.tenantId, input.id, updates);
      if (!result.count) throw new AppError("Unit not found", 404, "UNIT_NOT_FOUND");
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: updates.status === "INACTIVE" ? "MASTER_DISABLED" : "MASTER_UPDATED", entityType: "unit", entityId: input.id, oldValue: old, newValue: updates, ipAddress: input.ipAddress });
    } catch (error) {
      if (error instanceof Error && (error.message.includes("tenantId_name") || error.message.includes("tenantId_code"))) {
        throw new AppError("Unit already exists", 409, "UNIT_DUPLICATE");
      }
      throw error;
    }
  }

  async remove(input: { tenantId: string; userId: string; id: string; ipAddress?: string }) {
    const old = await this.unitRepository.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Unit not found", 404, "UNIT_NOT_FOUND");
    const usage = await this.unitRepository.findUsageCount(input.id);
    if (usage > 0) throw new AppError("Unit is already used by materials", 409, "UNIT_IN_USE");

    const result = await this.unitRepository.softDelete(input.tenantId, input.id);
    if (!result.count) throw new AppError("Unit not found", 404, "UNIT_NOT_FOUND");
    await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "MASTER_DELETED", entityType: "unit", entityId: input.id, oldValue: old, ipAddress: input.ipAddress });
  }
}
