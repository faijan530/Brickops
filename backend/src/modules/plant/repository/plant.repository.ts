import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { SubscriptionAccessService } from "../../../core/subscription/subscription-access.service";

export type PlantUpdateInput = Partial<{
  name: string;
  address: string;
  state: string;
  district: string;
  status: "ACTIVE" | "INACTIVE";
  responsibleUserId: string | null;
}>;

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
    ipAddress?: string;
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
        data: {
          tenantId: input.tenantId,
          userId: input.createdByUserId,
          plantId: plant.id,
          isActive: true
        }
      });

      // Keep the creation record and its audit event in one transaction. A failed
      // audit write must not leave a successfully-created plant behind while the
      // API reports failure to the caller.
      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdByUserId,
          plantId: plant.id,
          action: "PLANT_CREATED",
          entityType: "plant",
          entityId: plant.id,
          newValue: plant as never,
          ipAddress: input.ipAddress
        }
      });

      return plant;
    });
  }

  async listPlantsByTenantId(tenantId: string, userId?: string, isOwner = true) {
    return prisma.plant.findMany({
      where: {
        tenantId,
        deletedAt: null,
        ...(!isOwner && userId
          ? {
              memberships: {
                some: { tenantId, userId, isActive: true }
              }
            }
          : {})
      },
      include: {
        responsibleUser: {
          select: {
            id: true,
            fullName: true,
            status: true,
            role: { select: { id: true, name: true } }
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });
  }

  async hasActivePlantAccess(tenantId: string, plantId: string, userId: string) {
    return prisma.userPlant.findFirst({
      where: {
        tenantId,
        plantId,
        userId,
        isActive: true,
        plant: { tenantId, deletedAt: null }
      },
      select: { id: true }
    });
  }

  async updatePlant(tenantId: string, plantId: string, input: PlantUpdateInput) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.plant.findFirst({
        where: { id: plantId, tenantId, deletedAt: null },
        select: { id: true, status: true, responsibleUserId: true }
      });
      if (!existing) return { count: 0 as const };

      if (input.status === "ACTIVE" && existing.status !== "ACTIVE") {
        await tx.$queryRaw`SELECT 1::int AS "locked" FROM (SELECT pg_advisory_xact_lock(hashtext(${tenantId} || ':plant-plan-limit')::bigint)) AS lock_call`;
        await this.subscriptionAccess.assertPlantLimit(tenantId, tx);
      } else {
        await this.subscriptionAccess.assertTenantOperationalAccess(tenantId, tx);
      }

      if (input.responsibleUserId !== undefined && input.responsibleUserId !== null) {
        const responsibleUser = await tx.user.findFirst({
          where: {
            id: input.responsibleUserId,
            tenantId,
            status: "ACTIVE",
            deletedAt: null,
            role: { name: "Owner" }
          },
          select: { id: true }
        });

        if (!responsibleUser) {
          throw new AppError(
            "Responsible person must be an active Owner from this tenant",
            400,
            "RESPONSIBLE_USER_INVALID"
          );
        }

        // UserPlant remains the plant-access authority. Upsert also safely reactivates
        // a legacy/inactive membership instead of creating a duplicate compound key.
        await tx.userPlant.upsert({
          where: {
            userId_plantId: {
              userId: responsibleUser.id,
              plantId
            }
          },
          create: {
            tenantId,
            userId: responsibleUser.id,
            plantId,
            isActive: true
          },
          update: {
            tenantId,
            isActive: true
          }
        });
      }

      const updatedPlant = await tx.plant.update({
        where: { id: plantId },
        data: input,
        include: {
          responsibleUser: {
            select: {
              id: true,
              fullName: true,
              status: true,
              role: { select: { id: true, name: true } }
            }
          }
        }
      });

      return {
        count: 1 as const,
        plant: updatedPlant,
        previousResponsibleUserId: existing.responsibleUserId
      };
    });
  }
}
