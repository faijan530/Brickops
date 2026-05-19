import { FinishedStockRepository } from "../repository/finished-stock.repository";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";

export class FinishedStockService {
  private readonly repo = new FinishedStockRepository();

  private async listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access finished stock for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async list(input: { tenantId: string; userId: string; plantId?: string; brickSizeId?: string; search?: string; page?: number; pageSize?: number }) {
    const userPlants = await this.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.list({ ...input, plantIds: scopedPlantIds });
  }

  async getSummary(input: { tenantId: string; userId: string; plantId?: string }) {
    const userPlants = await this.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.getSummary({ tenantId: input.tenantId, plantId: input.plantId, plantIds: scopedPlantIds });
  }

  async availability(input: { tenantId: string; userId: string; plantId: string; brickSizeIds: string[] }) {
    const userPlants = await this.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, input.plantId);
    const rows = await this.repo.listAvailability({
      tenantId: input.tenantId,
      plantId: input.plantId,
      brickSizeIds: Array.from(new Set(input.brickSizeIds))
    });
    const byBrickSizeId = new Map(rows.map((row) => [row.brickSizeId, row]));
    return input.brickSizeIds.map((brickSizeId) => {
      const row = byBrickSizeId.get(brickSizeId);
      return {
        brickSizeId,
        availableQuantity: row?.availableQuantity ?? 0,
        damagedQuantity: row?.damagedQuantity ?? 0,
        updatedAt: row?.updatedAt ?? null
      };
    });
  }
}
