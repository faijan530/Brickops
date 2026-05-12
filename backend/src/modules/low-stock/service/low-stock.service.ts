import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { getLowStockSeverity, getShortageQty } from "./low-stock.utils";

export class LowStockService {
  private async listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access inventory for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async list(input: { tenantId: string; userId: string; plantId?: string }) {
    const userPlants = await this.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return prisma.materialStock.findMany({
      where: {
        tenantId: input.tenantId,
        ...(input.plantId ? { plantId: input.plantId } : {}),
        ...(scopedPlantIds && !input.plantId ? { plantId: { in: scopedPlantIds } } : {}),
        OR: [
          { currentQuantity: { lt: prisma.materialStock.fields.lowStockThreshold } },
          { currentQuantity: { lte: 0 } }
        ]
      },
      include: { material: { include: { unit: true } }, plant: true, unit: true },
      orderBy: [{ currentQuantity: "asc" }]
    });
  }

  toLowStockDto<T extends { currentQuantity: unknown; lowStockThreshold: unknown }>(row: T) {
    const quantity = Number(row.currentQuantity ?? 0);
    const threshold = Number(row.lowStockThreshold ?? 0);
    return {
      ...row,
      severity: getLowStockSeverity(quantity, threshold),
      shortageQty: String(getShortageQty(quantity, threshold))
    };
  }
}
