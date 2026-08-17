import { prisma } from "../../../core/prisma/client";
import { SubscriptionAccessService } from "../../../core/subscription/subscription-access.service";

export class PlantRepository {
  private readonly subscriptionAccess = new SubscriptionAccessService();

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
      await tx.$queryRaw`SELECT 1::int AS "locked" FROM (SELECT pg_advisory_xact_lock(hashtext(${input.tenantId} || ':plant-plan-limit')::bigint)) AS lock_call`;
      await this.subscriptionAccess.assertPlantLimit(input.tenantId, tx);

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
    return prisma.$transaction(async (tx) => {
      const existing = await tx.plant.findFirst({ where: { id: plantId, tenantId, deletedAt: null }, select: { id: true, status: true } });
      if (!existing) return { count: 0 };
      if (input.status === "ACTIVE" && existing.status !== "ACTIVE") {
        await tx.$queryRaw`SELECT 1::int AS "locked" FROM (SELECT pg_advisory_xact_lock(hashtext(${tenantId} || ':plant-plan-limit')::bigint)) AS lock_call`;
        await this.subscriptionAccess.assertPlantLimit(tenantId, tx);
      } else {
        await this.subscriptionAccess.assertTenantOperationalAccess(tenantId, tx);
      }
      return tx.plant.updateMany({ where: { id: plantId, tenantId, deletedAt: null }, data: input });
    });
  }
}
