import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { MaterialRepository } from "../repository/material.repository";

export class MaterialService {
  private readonly repo = new MaterialRepository();
  private readonly auditRepository = new AuditRepository();

  async create(input: { tenantId: string; userId: string; name: string; unitId: string; description?: string; ipAddress?: string }) {
    const unit = await this.repo.unitBelongsToTenant(input.tenantId, input.unitId);
    if (!unit) throw new AppError("Unit not found", 404, "UNIT_NOT_FOUND");

    try {
      const material = await this.repo.create(input.tenantId, { name: input.name, unitId: input.unitId, description: input.description });
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "MASTER_CREATED", entityType: "material", entityId: material.id, newValue: material, ipAddress: input.ipAddress });
      return material;
    } catch (error) {
      if (error instanceof Error && error.message.includes("tenantId_name")) throw new AppError("Material already exists", 409, "MATERIAL_DUPLICATE");
      throw error;
    }
  }

  list(tenantId: string) { return this.repo.list(tenantId); }

  async update(input: { tenantId: string; userId: string; id: string; updates: Partial<{ name: string; unitId: string; description: string | null; status: "ACTIVE" | "INACTIVE" }>; ipAddress?: string }) {
    const old = await this.repo.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Material not found", 404, "MATERIAL_NOT_FOUND");
    if (input.updates.unitId) {
      const unit = await this.repo.unitBelongsToTenant(input.tenantId, input.updates.unitId);
      if (!unit) throw new AppError("Unit not found", 404, "UNIT_NOT_FOUND");
    }

    try {
      const result = await this.repo.update(input.tenantId, input.id, input.updates);
      if (!result.count) throw new AppError("Material not found", 404, "MATERIAL_NOT_FOUND");
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: input.updates.status === "INACTIVE" ? "MASTER_DISABLED" : "MASTER_UPDATED", entityType: "material", entityId: input.id, oldValue: old, newValue: input.updates, ipAddress: input.ipAddress });
    } catch (error) {
      if (error instanceof Error && error.message.includes("tenantId_name")) throw new AppError("Material already exists", 409, "MATERIAL_DUPLICATE");
      throw error;
    }
  }

  async remove(input: { tenantId: string; userId: string; id: string; ipAddress?: string }) {
    const old = await this.repo.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Material not found", 404, "MATERIAL_NOT_FOUND");
    const result = await this.repo.softDelete(input.tenantId, input.id);
    if (!result.count) throw new AppError("Material not found", 404, "MATERIAL_NOT_FOUND");
    await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "MASTER_DELETED", entityType: "material", entityId: input.id, oldValue: old, ipAddress: input.ipAddress });
  }
}
