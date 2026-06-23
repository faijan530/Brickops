import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { MaterialStockRepository } from "../repository/material-stock.repository";
import { getLowStockSeverity, getShortageQty } from "../../low-stock/service/low-stock.utils";

export class MaterialStockService {
  private readonly repo = new MaterialStockRepository();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access inventory for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async list(input: { tenantId: string; userId: string; plantId?: string; lowOnly?: boolean }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    const rows = await this.repo.list(input.tenantId, input.plantId, input.lowOnly, scopedPlantIds);
    return rows.map((row) => this.toStockDto(row));
  }

  async summary(input: { tenantId: string; userId: string; plantId?: string }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.summary(input.tenantId, input.plantId, scopedPlantIds);
  }

  async updateThreshold(input: {
    tenantId: string;
    userId: string;
    stockId: string;
    lowStockThreshold: number;
    ipAddress?: string;
  }) {
    const stock = await this.repo.findById(input.tenantId, input.stockId);
    if (!stock) throw new AppError("Material stock not found", 404, "MATERIAL_STOCK_NOT_FOUND");

    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, stock.plantId);

    const updated = await this.repo.updateThreshold({
      tenantId: input.tenantId,
      stockId: input.stockId,
      lowStockThreshold: input.lowStockThreshold
    });

    await prisma.auditLog.create({
      data: {
        tenantId: input.tenantId,
        userId: input.userId,
        action: "MATERIAL_LOW_STOCK_THRESHOLD_UPDATED",
        entityType: "material_stock",
        entityId: updated.id,
        oldValue: { lowStockThreshold: String(stock.lowStockThreshold) } as never,
        newValue: { lowStockThreshold: String(updated.lowStockThreshold), plantId: updated.plantId, materialId: updated.materialId } as never,
        ipAddress: input.ipAddress
      }
    });

    return this.toStockDto(updated);
  }

  async updateRate(input: {
    tenantId: string;
    userId: string;
    stockId: string;
    unitRate: number;
    reason: string;
    ipAddress?: string;
  }) {
    const stock = await this.repo.findById(input.tenantId, input.stockId);
    if (!stock) throw new AppError("Material stock not found", 404, "MATERIAL_STOCK_NOT_FOUND");

    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, stock.plantId);

    const oldRate = stock.unitRate ? Number(stock.unitRate) : null;
    const quantity = Number(stock.currentQuantity);
    const oldVal = quantity * (oldRate ?? 0);
    const newVal = quantity * input.unitRate;
    const affectedValue = newVal - oldVal;

    await prisma.$transaction(async (tx) => {
      await tx.materialStock.update({
        where: { id: input.stockId },
        data: { unitRate: input.unitRate }
      });

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "MATERIAL_UNIT_RATE_UPDATED",
          entityType: "material_stock",
          entityId: input.stockId,
          oldValue: {
            unitRate: oldRate != null ? String(oldRate) : null,
            inventoryValue: String(oldVal.toFixed(2))
          } as never,
          newValue: {
            unitRate: String(input.unitRate),
            inventoryValue: String(newVal.toFixed(2)),
            reason: input.reason,
            plantId: stock.plantId,
            materialId: stock.materialId,
            affectedInventoryValue: String(affectedValue.toFixed(2))
          } as never,
          ipAddress: input.ipAddress
        }
      });

      await tx.dashboardCache.deleteMany({
        where: { tenantId: input.tenantId }
      });
    });

    const updatedWithRelations = await this.repo.findById(input.tenantId, input.stockId);
    if (!updatedWithRelations) throw new AppError("Material stock not found", 404, "MATERIAL_STOCK_NOT_FOUND");
    return this.toStockDto(updatedWithRelations);
  }

  private toStockDto<T extends { currentQuantity: unknown; lowStockThreshold: unknown }>(row: T) {
    const quantity = Number(row.currentQuantity ?? 0);
    const threshold = Number(row.lowStockThreshold ?? 0);
    return {
      ...row,
      severity: threshold > quantity ? getLowStockSeverity(quantity, threshold) : null,
      shortageQty: String(getShortageQty(quantity, threshold))
    };
  }
}
