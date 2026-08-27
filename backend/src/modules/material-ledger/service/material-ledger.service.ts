import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { MaterialLedgerRepository, type MaterialLedgerTypeFilter } from "../repository/material-ledger.repository";

export class MaterialLedgerService {
  private readonly repo = new MaterialLedgerRepository();

  private async listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access inventory for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async list(input: {
    tenantId: string;
    userId: string;
    plantId?: string;
    materialId?: string;
    ledgerType?: MaterialLedgerTypeFilter;
    page?: number;
    pageSize?: number;
  }) {
    const userPlants = await this.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.list({ ...input, plantIds: scopedPlantIds });
  }
}
