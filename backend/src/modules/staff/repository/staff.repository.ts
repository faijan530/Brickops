import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { SubscriptionAccessService } from "../../../core/subscription/subscription-access.service";
import { EntityStatus, Prisma } from "@prisma/client";

export interface ListStaffFilters {
  page?: number;
  pageSize?: number;
  search?: string;
  roleId?: string;
  plantId?: string;
  status?: EntityStatus;
}

export class StaffRepository {
  private readonly subscriptionAccess = new SubscriptionAccessService();

  async list(tenantId: string, filters: ListStaffFilters) {
    const page = Number(filters.page) || 1;
    const pageSize = Number(filters.pageSize) || 10;
    const skip = (page - 1) * pageSize;

    const where: Prisma.UserWhereInput = {
      tenantId,
      deletedAt: null,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.roleId ? { roleId: filters.roleId } : {}),
      ...(filters.plantId
        ? {
            memberships: {
              some: { plantId: filters.plantId, isActive: true }
            }
          }
        : {}),
      ...(filters.search
        ? {
            OR: [
              { fullName: { contains: filters.search, mode: "insensitive" } },
              { mobile: { contains: filters.search, mode: "insensitive" } },
              { email: { contains: filters.search, mode: "insensitive" } }
            ]
          }
        : {})
    };

    const [rows, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          fullName: true,
          email: true,
          mobile: true,
          status: true,
          createdAt: true,
          role: { select: { id: true, name: true } },
          memberships: {
            where: { isActive: true },
            select: {
              plant: { select: { id: true, name: true } }
            }
          },
          cashiersUser: {
            select: { id: true, plantId: true, isActive: true }
          }
        },
        orderBy: { fullName: "asc" },
        skip,
        take: pageSize
      }),
      prisma.user.count({ where })
    ]);

    return { rows, total, page, pageSize };
  }

  async getById(tenantId: string, id: string) {
    const user = await prisma.user.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        role: true,
        memberships: {
          where: { isActive: true },
          include: { plant: true }
        },
        cashiersUser: {
          include: { plant: true }
        }
      }
    });
    if (!user) throw new AppError("Staff member not found", 404, "STAFF_NOT_FOUND");
    return user;
  }

  async create(
    tenantId: string,
    creatorId: string,
    input: {
      fullName: string;
      mobile: string;
      email?: string | null;
      roleId: string;
      plantIds: string[];
      passwordHash: string;
      status: EntityStatus;
      createCashier: boolean;
      cashierPlantId?: string;
      openingBalance: Prisma.Decimal;
      ipAddress?: string;
    }
  ) {
    return prisma.$transaction(async (tx) => {
      // 1. Verify role exists and belongs to tenant
      const role = await tx.role.findFirst({
        where: { id: input.roleId, tenantId }
      });
      if (!role) throw new AppError("Role not found in this tenant", 400, "ROLE_INVALID");

      // 2. Verify plants exist and belong to tenant
      const plants = await tx.plant.findMany({
        where: { id: { in: input.plantIds }, tenantId, status: "ACTIVE", deletedAt: null }
      });
      if (plants.length !== input.plantIds.length) {
        throw new AppError("One or more assigned plants are invalid or do not belong to the tenant", 400, "PLANTS_INVALID");
      }

      // 3. Check duplicate user
      const existingUser = await tx.user.findFirst({
        where: {
          deletedAt: null,
          OR: [
            { mobile: input.mobile },
            ...(input.email ? [{ email: input.email.toLowerCase() }] : [])
          ]
        }
      });
      if (existingUser) {
        throw new AppError("A staff member with this mobile or email already exists", 409, "STAFF_DUPLICATE");
      }

      // 4. Serialize quota-sensitive creation by tenant so concurrent requests cannot
      // both observe the same remaining slot.
      if (input.status === EntityStatus.ACTIVE) {
        await tx.$queryRaw`SELECT 1::int AS "locked" FROM (SELECT pg_advisory_xact_lock(hashtext(${tenantId} || ':user-plan-limit')::bigint)) AS lock_call`;
        await this.subscriptionAccess.assertUserLimit(tenantId, tx);
      } else {
        await this.subscriptionAccess.assertTenantOperationalAccess(tenantId, tx);
      }

      // 5. Create User
      const user = await tx.user.create({
        data: {
          tenantId,
          fullName: input.fullName,
          mobile: input.mobile,
          email: input.email?.toLowerCase() || null,
          passwordHash: input.passwordHash,
          roleId: input.roleId,
          status: input.status
        }
      });

      // 6. Create UserPlant memberships
      await tx.userPlant.createMany({
        data: input.plantIds.map((plantId) => ({
          tenantId,
          userId: user.id,
          plantId,
          isActive: true
        }))
      });

      // 7. Optional Cashier creation
      let cashier = null;
      if (input.createCashier && input.cashierPlantId) {
        cashier = await tx.cashier.create({
          data: {
            tenantId,
            userId: user.id,
            plantId: input.cashierPlantId,
            openingBalance: input.openingBalance,
            isActive: input.status === "ACTIVE",
            createdBy: creatorId
          }
        });

        if (input.openingBalance.greaterThan(0)) {
          await tx.cashierLedger.create({
            data: {
              tenantId,
              plantId: input.cashierPlantId,
              cashierId: cashier.id,
              transactionType: "OPENING_BALANCE",
              referenceType: "OPENING_BALANCE",
              referenceId: cashier.id,
              creditAmount: input.openingBalance,
              debitAmount: new Prisma.Decimal(0),
              transactionDate: new Date(),
              status: "ACTIVE",
              remarks: "Opening Balance",
              createdBy: creatorId,
              idempotencyKey: `${tenantId}:CASHIER:${cashier.id}:OPENING_BALANCE`
            }
          });
        }
      }

      // 8. Write AuditLogs
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: creatorId,
          action: "STAFF_CREATED",
          entityType: "user",
          entityId: user.id,
          newValue: { fullName: user.fullName, roleId: user.roleId, status: user.status } as any,
          ipAddress: input.ipAddress
        }
      });

      if (cashier) {
        await tx.auditLog.create({
          data: {
            tenantId,
            userId: creatorId,
            action: "STAFF_CASHIER_CREATED",
            entityType: "cashier",
            entityId: cashier.id,
            newValue: { plantId: cashier.plantId, openingBalance: input.openingBalance.toString() } as any,
            ipAddress: input.ipAddress
          }
        });
      }

      return user;
    });
  }

  async update(
    tenantId: string,
    id: string,
    updaterId: string,
    input: {
      fullName?: string;
      mobile?: string;
      email?: string | null;
      roleId?: string;
      plantIds?: string[];
      status?: EntityStatus;
      ipAddress?: string;
    }
  ) {
    return prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findFirst({
        where: { id, tenantId, deletedAt: null }
      });
      if (!existingUser) throw new AppError("Staff member not found", 404, "STAFF_NOT_FOUND");

      if (input.status === EntityStatus.ACTIVE && existingUser.status !== EntityStatus.ACTIVE) {
        await tx.$queryRaw`SELECT 1::int AS "locked" FROM (SELECT pg_advisory_xact_lock(hashtext(${tenantId} || ':user-plan-limit')::bigint)) AS lock_call`;
        await this.subscriptionAccess.assertUserLimit(tenantId, tx);
      } else {
        await this.subscriptionAccess.assertTenantOperationalAccess(tenantId, tx);
      }

      const ownerRole = await tx.role.findFirst({
        where: { tenantId, name: "Owner" }
      });

      const updates: Prisma.UserUpdateInput = {};
      let shouldRevokeSessions = false;
      let roleChanged = false;
      let plantsChanged = false;
      let statusChanged = false;

      // 1. Last Owner and Self Demotion Checks
      if (ownerRole) {
        const isTargetOwner = existingUser.roleId === ownerRole.id;
        const isChangingRoleFromOwner = isTargetOwner && input.roleId && input.roleId !== ownerRole.id;
        const isDeactivatingOwner = isTargetOwner && existingUser.status === "ACTIVE" && input.status === "INACTIVE";

        if (isChangingRoleFromOwner || isDeactivatingOwner) {
          const activeOwnerCount = await tx.user.count({
            where: {
              tenantId,
              roleId: ownerRole.id,
              status: "ACTIVE",
              deletedAt: null
            }
          });
          if (activeOwnerCount <= 1) {
            throw new AppError("Cannot demote or deactivate the last active Owner.", 400, "LAST_OWNER_PROTECTION");
          }
        }
      }

      // 2. Validate role change
      if (input.roleId && input.roleId !== existingUser.roleId) {
        const role = await tx.role.findFirst({ where: { id: input.roleId, tenantId } });
        if (!role) throw new AppError("Role not found in this tenant", 400, "ROLE_INVALID");
        updates.role = { connect: { id: input.roleId } };
        shouldRevokeSessions = true;
        roleChanged = true;
      }

      // 3. Profile details checks
      if (input.fullName) updates.fullName = input.fullName;
      if (input.mobile && input.mobile !== existingUser.mobile) {
        const dupMobile = await tx.user.findFirst({
          where: { mobile: input.mobile, deletedAt: null, id: { not: id } }
        });
        if (dupMobile) throw new AppError("Mobile number is already registered", 409, "STAFF_DUPLICATE");
        updates.mobile = input.mobile;
      }
      if (input.email !== undefined && input.email !== existingUser.email) {
        if (input.email) {
          const dupEmail = await tx.user.findFirst({
            where: { email: input.email.toLowerCase(), deletedAt: null, id: { not: id } }
          });
          if (dupEmail) throw new AppError("Email is already registered", 409, "STAFF_DUPLICATE");
          updates.email = input.email.toLowerCase();
        } else {
          updates.email = null;
        }
      }

      // 4. Plant membership updates & validations
      let oldPlantIds: string[] = [];
      if (input.plantIds) {
        const currentMemberships = await tx.userPlant.findMany({
          where: { userId: id, tenantId, isActive: true }
        });
        oldPlantIds = currentMemberships.map((m) => m.plantId);

        const newPlantIds = input.plantIds;
        const addedPlantIds = newPlantIds.filter((pid) => !oldPlantIds.includes(pid));
        const removedPlantIds = oldPlantIds.filter((pid) => !newPlantIds.includes(pid));

        if (addedPlantIds.length > 0 || removedPlantIds.length > 0) {
          plantsChanged = true;
          shouldRevokeSessions = true;

          // Check if any removed plant has an active cashier account for this user
          if (removedPlantIds.length > 0) {
            const activeCashiers = await tx.cashier.findMany({
              where: { userId: id, tenantId, plantId: { in: removedPlantIds }, isActive: true }
            });
            if (activeCashiers.length > 0) {
              throw new AppError(
                "A plant assignment cannot be removed while the staff member has an active Cashier account for that plant. Deactivate the Cashier account first.",
                400,
                "ACTIVE_CASHIER_PLANT_REMOVAL_RESTRICTED"
              );
            }

            const responsiblePlants = await tx.plant.findMany({
              where: {
                tenantId,
                id: { in: removedPlantIds },
                responsibleUserId: id,
                deletedAt: null
              },
              select: { id: true, name: true }
            });
            if (responsiblePlants.length > 0) {
              const plantNames = responsiblePlants.map((p) => p.name).join(", ");
              throw new AppError(
                `Cannot remove plant assignment while this staff member is designated as the responsible person for plant(s): ${plantNames}. Reassign or clear plant responsibility first.`,
                400,
                "STAFF_RESPONSIBLE_PLANT_REMOVAL_RESTRICTED"
              );
            }
          }

          // Validate new plant IDs
          if (addedPlantIds.length > 0) {
            const plants = await tx.plant.findMany({
              where: { id: { in: addedPlantIds }, tenantId, status: "ACTIVE", deletedAt: null }
            });
            if (plants.length !== addedPlantIds.length) {
              throw new AppError("One or more assigned plants are invalid or deactivated", 400, "PLANTS_INVALID");
            }
          }

          // Perform membership changes
          if (removedPlantIds.length > 0) {
            await tx.userPlant.deleteMany({
              where: { userId: id, plantId: { in: removedPlantIds } }
            });
          }
          if (addedPlantIds.length > 0) {
            await tx.userPlant.createMany({
              data: addedPlantIds.map((plantId) => ({
                tenantId,
                userId: id,
                plantId,
                isActive: true
              }))
            });
          }
        }
      }

      // 5. Status checks (deactivation deactivates cashiers atomically)
      if (input.status && input.status !== existingUser.status) {
        updates.status = input.status;
        statusChanged = true;
        shouldRevokeSessions = true;

        if (input.status === "INACTIVE") {
          const responsiblePlants = await tx.plant.findMany({
            where: {
              tenantId,
              responsibleUserId: id,
              deletedAt: null
            },
            select: { id: true, name: true }
          });

          if (responsiblePlants.length > 0) {
            const plantNames = responsiblePlants.map((p) => p.name).join(", ");
            throw new AppError(
              `Cannot deactivate staff member while they are designated as the primary responsible person for plant(s): ${plantNames}. Reassign or clear plant responsibility first.`,
              400,
              "STAFF_RESPONSIBLE_PERSON_DEACTIVATION_RESTRICTED"
            );
          }

          // Find all active cashier records
          const activeCashiers = await tx.cashier.findMany({
            where: { userId: id, tenantId, isActive: true }
          });

          for (const cashier of activeCashiers) {
            await tx.cashier.update({
              where: { id: cashier.id },
              data: { isActive: false }
            });

            await tx.auditLog.create({
              data: {
                tenantId,
                userId: updaterId,
                action: "STAFF_CASHIER_DEACTIVATED",
                entityType: "cashier",
                entityId: cashier.id,
                oldValue: { isActive: true } as any,
                newValue: { isActive: false } as any,
                ipAddress: input.ipAddress
              }
            });
          }
        }
      }

      // 6. Save User updates
      const updatedUser = await tx.user.update({
        where: { id },
        data: updates
      });

      // 7. Revoke active sessions if required
      if (shouldRevokeSessions) {
        await tx.session.updateMany({
          where: { userId: id, status: "ACTIVE" },
          data: { status: "REVOKED", revokedAt: new Date() }
        });
      }

      // 8. Write AuditLogs
      if (roleChanged) {
        await tx.auditLog.create({
          data: {
            tenantId,
            userId: updaterId,
            action: "STAFF_ROLE_CHANGED",
            entityType: "user",
            entityId: id,
            oldValue: { roleId: existingUser.roleId } as any,
            newValue: { roleId: input.roleId } as any,
            ipAddress: input.ipAddress
          }
        });
      }

      if (plantsChanged) {
        await tx.auditLog.create({
          data: {
            tenantId,
            userId: updaterId,
            action: "STAFF_PLANTS_CHANGED",
            entityType: "user",
            entityId: id,
            oldValue: { plantIds: oldPlantIds } as any,
            newValue: { plantIds: input.plantIds } as any,
            ipAddress: input.ipAddress
          }
        });
      }

      if (statusChanged) {
        const action = input.status === "ACTIVE" ? "STAFF_ACTIVATED" : "STAFF_DEACTIVATED";
        await tx.auditLog.create({
          data: {
            tenantId,
            userId: updaterId,
            action,
            entityType: "user",
            entityId: id,
            oldValue: { status: existingUser.status } as any,
            newValue: { status: input.status } as any,
            ipAddress: input.ipAddress
          }
        });
      }

      if (!roleChanged && !plantsChanged && !statusChanged) {
        await tx.auditLog.create({
          data: {
            tenantId,
            userId: updaterId,
            action: "STAFF_UPDATED",
            entityType: "user",
            entityId: id,
            newValue: updates as any,
            ipAddress: input.ipAddress
          }
        });
      }

      return updatedUser;
    });
  }

  async getOptionsRoles(tenantId: string) {
    return prisma.role.findMany({
      where: { tenantId },
      orderBy: { name: "asc" }
    });
  }

  async getOptionsPlants(tenantId: string) {
    return prisma.plant.findMany({
      where: { tenantId, status: "ACTIVE", deletedAt: null },
      orderBy: { name: "asc" }
    });
  }
}
