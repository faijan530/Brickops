import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { BrickRepository } from "../repository/brick.repository";

export class BrickService {
  private readonly brickRepository = new BrickRepository();
  private readonly auditRepository = new AuditRepository();

  async create(input: { tenantId: string; userId: string; name: string; sizeLabel: string; description?: string; ipAddress?: string }) {
    try {
      const brick = await this.brickRepository.create(input.tenantId, { name: input.name, sizeLabel: input.sizeLabel, description: input.description });
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "MASTER_CREATED", entityType: "brick_size", entityId: brick.id, newValue: brick, ipAddress: input.ipAddress });
      return brick;
    } catch (error) {
      if (error instanceof Error && error.message.includes("tenantId_name")) {
        throw new AppError("Brick size name already exists", 409, "BRICK_DUPLICATE_NAME");
      }
      throw error;
    }
  }

  list(tenantId: string) {
    return this.brickRepository.list(tenantId);
  }

  async update(input: { tenantId: string; userId: string; id: string; updates: Partial<{ name: string; sizeLabel: string; description: string | null; status: "ACTIVE" | "INACTIVE" }>; ipAddress?: string }) {
    const old = await this.brickRepository.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Brick size not found", 404, "BRICK_NOT_FOUND");

    try {
      const updated = await this.brickRepository.update(input.tenantId, input.id, input.updates);
      if (!updated.count) throw new AppError("Brick size not found", 404, "BRICK_NOT_FOUND");
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: input.updates.status === "INACTIVE" ? "MASTER_DISABLED" : "MASTER_UPDATED", entityType: "brick_size", entityId: input.id, oldValue: old, newValue: input.updates, ipAddress: input.ipAddress });
    } catch (error) {
      if (error instanceof Error && error.message.includes("tenantId_name")) {
        throw new AppError("Brick size name already exists", 409, "BRICK_DUPLICATE_NAME");
      }
      throw error;
    }
  }

  async remove(input: { tenantId: string; userId: string; id: string; ipAddress?: string }) {
    const old = await this.brickRepository.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Brick size not found", 404, "BRICK_NOT_FOUND");

    const result = await this.brickRepository.softDelete(input.tenantId, input.id);
    if (!result.count) throw new AppError("Brick size not found", 404, "BRICK_NOT_FOUND");

    await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "MASTER_DELETED", entityType: "brick_size", entityId: input.id, oldValue: old, ipAddress: input.ipAddress });
  }
}
