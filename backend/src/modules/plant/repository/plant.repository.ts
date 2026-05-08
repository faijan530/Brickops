import { prisma } from "../../../core/prisma/client";

export class PlantRepository {
  async createPlant(input: {
    tenantId: string;
    name: string;
    address: string;
    state: string;
    district: string;
    createdByUserId: string;
    mobile?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const plant = await tx.plant.create({
        data: {
          tenantId: input.tenantId,
          name: input.name,
          address: input.address,
          state: input.state,
          district: input.district,
          mobile: input.mobile
        }
      });

      await tx.userPlant.create({
        data: { tenantId: input.tenantId, userId: input.createdByUserId, plantId: plant.id }
      });

      return plant;
    });
  }

  async listPlantsByTenantId(tenantId: string) {
    return prisma.plant.findMany({ where: { tenantId, deletedAt: null }, orderBy: { createdAt: "desc" } });
  }

  async updatePlant(
    tenantId: string,
    plantId: string,
    input: Partial<{ name: string; address: string; state: string; district: string; status: "ACTIVE" | "INACTIVE" }>
  ) {
    return prisma.plant.updateMany({ where: { id: plantId, tenantId, deletedAt: null }, data: input });
  }
}