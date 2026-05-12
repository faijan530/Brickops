import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { getLowStockSeverity, getShortageQty } from "../../low-stock/service/low-stock.utils";

export class InventorySyncService {
  private async listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access inventory for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async snapshot(input: { tenantId: string; userId: string; plantId?: string }) {
    const userPlants = await this.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    const plantFilter =
      input.plantId ? { plantId: input.plantId } : scopedPlantIds ? { plantId: { in: scopedPlantIds } } : {};

    const [stocks, purchases, lowStock] = await Promise.all([
      prisma.materialStock.findMany({
        where: { tenantId: input.tenantId, ...plantFilter },
        include: { material: { include: { unit: true } }, plant: true, unit: true }
      }),
      prisma.materialPurchase.findMany({
        where: { tenantId: input.tenantId, ...plantFilter },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 100
      }),
      prisma.materialStock.findMany({
        where: { tenantId: input.tenantId, ...plantFilter, currentQuantity: { lt: prisma.materialStock.fields.lowStockThreshold } },
        include: { material: true, plant: true }
      })
    ]);
    const lowStockWithSeverity = lowStock.map((row) => {
      const quantity = Number(row.currentQuantity ?? 0);
      const threshold = Number(row.lowStockThreshold ?? 0);
      return {
        ...row,
        severity: getLowStockSeverity(quantity, threshold),
        shortageQty: String(getShortageQty(quantity, threshold))
      };
    });

    return { stocks, purchases, lowStock: lowStockWithSeverity, generatedAt: new Date().toISOString() };
  }
}
