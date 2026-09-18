import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { MaterialPurchaseRepository } from "../../material-purchase/repository/material-purchase.repository";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import { MaterialAdjustmentRepository } from "../repository/material-adjustment.repository";
export class MaterialAdjustmentService {
  private readonly repo = new MaterialAdjustmentRepository(); private readonly purchaseRepo = new MaterialPurchaseRepository(); private readonly auditRepository = new AuditRepository();
  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access inventory for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }
  async create(input: { tenantId: string; userId: string; plantId: string; materialId: string; adjustmentType: "INCREMENT" | "DECREMENT"; quantity: number; reason: string; notes?: string; idempotencyKey?: string; ipAddress?: string }) {
    const material = await this.purchaseRepo.findMaterial(input.tenantId, input.materialId); if (!material) throw new AppError("Material not found", 404, "MATERIAL_NOT_FOUND");
    const userPlants = await this.purchaseRepo.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, input.plantId);
    try {
      const result = await this.repo.createWithStockAndLedger({ tenantId: input.tenantId, plantId: input.plantId, materialId: input.materialId, unitId: material.unitId, adjustmentType: input.adjustmentType, quantity: new Prisma.Decimal(input.quantity), reason: input.reason, notes: input.notes, idempotencyKey: input.idempotencyKey, createdBy: input.userId });
      if (!result.reused) {
        await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "MATERIAL_ADJUSTMENT_CREATED", entityType: "material_adjustment", entityId: result.adjustment.id, newValue: result.adjustment, ipAddress: input.ipAddress });
        await businessNotificationHooks.inventoryAdjustmentRecorded({
          tenantId: input.tenantId,
          actorUserId: input.userId,
          plantId: input.plantId,
          adjustmentId: result.adjustment.id,
          materialId: input.materialId,
          adjustmentType: input.adjustmentType,
          quantity: input.quantity,
          reason: input.reason
        });
      }
      return result;
    } catch (error) {
      if (error instanceof Error && error.message === "NEGATIVE_STOCK") throw new AppError("Adjustment would result in negative stock", 400, "MATERIAL_STOCK_NEGATIVE");
      throw error;
    }
  }
}

