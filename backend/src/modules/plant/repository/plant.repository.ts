import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { SubscriptionAccessService } from "../../../core/subscription/subscription-access.service";
import { requirePlantReselectionForSessions } from "../../auth/service/session.service";

export type PlantUpdateInput = Partial<{
  name: string;
  address: string;
  state: string;
  district: string;
  status: "ACTIVE" | "INACTIVE";
  responsibleUserId: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
}>;

export class PlantRepository {
  private readonly subscriptionAccess = new SubscriptionAccessService();

  private async lockDefaultPlant(tx: Prisma.TransactionClient, tenantId: string) {
    await tx.$queryRaw`SELECT 1::int AS "locked" FROM (SELECT pg_advisory_xact_lock(hashtext(${tenantId} || ':default-plant')::bigint)) AS lock_call`;
  }

  async createPlant(input: {
    tenantId: string;
    name: string;
    address: string;
    state: string;
    district: string;
    createdByUserId: string;
    mobile?: string;
    latitude?: number | null;
    longitude?: number | null;
    timezone?: string | null;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1::int AS "locked" FROM (SELECT pg_advisory_xact_lock(hashtext(${input.tenantId} || ':plant-plan-limit')::bigint)) AS lock_call`;
      await this.subscriptionAccess.assertPlantLimit(input.tenantId, tx);
      await this.lockDefaultPlant(tx, input.tenantId);

      const currentDefault = await tx.plant.findFirst({
        where: {
          tenantId: input.tenantId,
          isDefault: true,
          status: "ACTIVE",
          deletedAt: null
        },
        select: { id: true }
      });

      const plant = await tx.plant.create({
        data: {
          tenantId: input.tenantId,
          name: input.name,
          address: input.address,
          state: input.state,
          district: input.district,
          mobile: input.mobile,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          timezone: input.timezone ?? null,
          isDefault: !currentDefault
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
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }]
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

  async updatePlant(
    tenantId: string,
    plantId: string,
    input: PlantUpdateInput,
    actor?: { userId: string; ipAddress?: string }
  ) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.plant.findFirst({
        where: { id: plantId, tenantId, deletedAt: null },
        select: {
          id: true,
          status: true,
          isDefault: true,
          responsibleUserId: true
        }
      });
      if (!existing) return { count: 0 as const };

      if (input.status === "ACTIVE" && existing.status !== "ACTIVE") {
        await tx.$queryRaw`SELECT 1::int AS "locked" FROM (SELECT pg_advisory_xact_lock(hashtext(${tenantId} || ':plant-plan-limit')::bigint)) AS lock_call`;
        await this.subscriptionAccess.assertPlantLimit(tenantId, tx);
      } else {
        await this.subscriptionAccess.assertTenantOperationalAccess(tenantId, tx);
      }

      await this.lockDefaultPlant(tx, tenantId);

      if (input.responsibleUserId !== undefined && input.responsibleUserId !== null) {
        const responsibleUser = await tx.user.findFirst({
          where: {
            id: input.responsibleUserId,
            tenantId,
            status: "ACTIVE",
            deletedAt: null
          },
          select: { id: true }
        });

        if (!responsibleUser) {
          throw new AppError(
            "Responsible person must be an active user from this tenant",
            400,
            "RESPONSIBLE_USER_INVALID"
          );
        }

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

      const data = {
        ...input,
        ...(input.status === "INACTIVE" ? { isDefault: false } : {})
      };

      await tx.plant.update({
        where: { id: plantId },
        data
      });

      if (input.status === "INACTIVE" && existing.status !== "INACTIVE") {
        const affectedSessions = await requirePlantReselectionForSessions(
          { tenantId, plantId },
          tx
        );
        if (affectedSessions.count > 0 && actor) {
          await tx.auditLog.create({
            data: {
              tenantId,
              userId: actor.userId,
              plantId,
              action: "PLANT_SESSIONS_RESELECTION_REQUIRED",
              entityType: "plant",
              entityId: plantId,
              newValue: { affectedSessionCount: affectedSessions.count },
              ipAddress: actor.ipAddress
            }
          });
        }
      }

      let defaultChanged = false;
      let defaultPlantId: string | null = null;

      if (existing.isDefault && input.status === "INACTIVE") {
        const fallback = await tx.plant.findFirst({
          where: {
            tenantId,
            id: { not: plantId },
            status: "ACTIVE",
            deletedAt: null
          },
          select: { id: true },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }]
        });
        if (fallback) {
          await tx.plant.update({
            where: { id: fallback.id },
            data: { isDefault: true }
          });
          defaultChanged = true;
          defaultPlantId = fallback.id;
        }
      } else if (input.status === "ACTIVE" && existing.status !== "ACTIVE") {
        const currentDefault = await tx.plant.findFirst({
          where: {
            tenantId,
            isDefault: true,
            status: "ACTIVE",
            deletedAt: null
          },
          select: { id: true }
        });
        if (!currentDefault) {
          await tx.plant.update({
            where: { id: plantId },
            data: { isDefault: true }
          });
          defaultChanged = true;
          defaultPlantId = plantId;
        }
      }

      if (defaultChanged && actor) {
        await tx.auditLog.create({
          data: {
            tenantId,
            userId: actor.userId,
            plantId: defaultPlantId ?? plantId,
            action: "PLANT_DEFAULT_CHANGED",
            entityType: "plant",
            entityId: defaultPlantId ?? plantId,
            oldValue: {
              defaultPlantId: existing.isDefault ? plantId : null
            },
            newValue: {
              defaultPlantId
            },
            ipAddress: actor.ipAddress
          }
        });
      }

      const updatedPlant = await tx.plant.findUniqueOrThrow({
        where: { id: plantId },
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
        previousResponsibleUserId: existing.responsibleUserId,
        defaultChanged,
        defaultPlantId
      };
    });
  }

  async setDefaultPlant(input: {
    tenantId: string;
    plantId: string;
    userId: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      await this.subscriptionAccess.assertTenantOperationalAccess(input.tenantId, tx);
      await this.lockDefaultPlant(tx, input.tenantId);

      const plant = await tx.plant.findFirst({
        where: {
          id: input.plantId,
          tenantId: input.tenantId,
          status: "ACTIVE",
          deletedAt: null
        },
        select: { id: true, isDefault: true }
      });
      if (!plant) {
        throw new AppError(
          "Only an active plant from this business can be set as default",
          400,
          "PLANT_DEFAULT_INVALID"
        );
      }

      if (!plant.isDefault) {
        const previous = await tx.plant.findFirst({
          where: {
            tenantId: input.tenantId,
            isDefault: true,
            deletedAt: null
          },
          select: { id: true }
        });

        await tx.plant.updateMany({
          where: {
            tenantId: input.tenantId,
            isDefault: true,
            deletedAt: null
          },
          data: { isDefault: false }
        });
        await tx.plant.update({
          where: { id: input.plantId },
          data: { isDefault: true }
        });

        await tx.auditLog.create({
          data: {
            tenantId: input.tenantId,
            userId: input.userId,
            plantId: input.plantId,
            action: "PLANT_DEFAULT_CHANGED",
            entityType: "plant",
            entityId: input.plantId,
            oldValue: { defaultPlantId: previous?.id ?? null },
            newValue: { defaultPlantId: input.plantId },
            ipAddress: input.ipAddress
          }
        });
      }

      return tx.plant.findUniqueOrThrow({
        where: { id: input.plantId },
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
    });
  }
}
