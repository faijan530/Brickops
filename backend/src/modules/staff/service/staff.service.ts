import { StaffRepository, ListStaffFilters } from "../repository/staff.repository";
import { hashPassword } from "../../auth/utils/password";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import { Prisma, EntityStatus } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";

export class StaffService {
  private readonly repository = new StaffRepository();

  async list(tenantId: string, filters: ListStaffFilters) {
    return this.repository.list(tenantId, filters);
  }

  async getById(tenantId: string, id: string) {
    return this.repository.getById(tenantId, id);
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
      password: string;
      status?: EntityStatus;
      createCashier?: boolean;
      cashierPlantId?: string;
      openingBalance?: number | string;
      ipAddress?: string;
    }
  ) {
    const passwordHash = await hashPassword(input.password);
    const balance = new Prisma.Decimal(input.openingBalance ?? 0);

    const user = await this.repository.create(tenantId, creatorId, {
      fullName: input.fullName,
      mobile: input.mobile,
      email: input.email,
      roleId: input.roleId,
      plantIds: input.plantIds,
      passwordHash,
      status: input.status ?? EntityStatus.ACTIVE,
      createCashier: input.createCashier ?? false,
      cashierPlantId: input.cashierPlantId,
      openingBalance: balance,
      ipAddress: input.ipAddress
    });
    await businessNotificationHooks.staffAccessChanged({
      tenantId,
      actorUserId: creatorId,
      affectedUserId: user.id,
      eventId: `CREATE:${user.id}`,
      message: `${user.fullName} was added to BrickOps. Review role and plant access if needed.`
    });
    return user;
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
    // If setting to inactive and target is updater, block self-deactivation to be safe
    if (id === updaterId && input.status === EntityStatus.INACTIVE) {
      throw new AppError("You cannot deactivate your own account.", 400, "SELF_DEACTIVATION_RESTRICTED");
    }

    if (input.status === EntityStatus.INACTIVE) {
      const responsiblePlants = await prisma.plant.findMany({
        where: {
          tenantId,
          responsibleUserId: id,
          deletedAt: null
        },
        select: { id: true, name: true },
        orderBy: { name: "asc" }
      });

      if (responsiblePlants.length > 0) {
        const names = responsiblePlants.slice(0, 3).map((plant) => plant.name).join(", ");
        const suffix = responsiblePlants.length > 3 ? ` and ${responsiblePlants.length - 3} more` : "";
        throw new AppError(
          `Reassign or clear plant responsibility before deactivating this staff member (${names}${suffix}).`,
          400,
          "RESPONSIBLE_STAFF_DEACTIVATION_RESTRICTED"
        );
      }
    }

    const user = await this.repository.update(tenantId, id, updaterId, input);
    const accessChanged = input.roleId !== undefined || input.plantIds !== undefined || input.status !== undefined;
    if (accessChanged) {
      const eventKey = [id, input.roleId ?? "", ...(input.plantIds ?? []).slice().sort(), input.status ?? ""].join(":");
      await businessNotificationHooks.staffAccessChanged({
        tenantId,
        actorUserId: updaterId,
        affectedUserId: id,
        eventId: `UPDATE:${eventKey}`,
        message: `${user.fullName}'s role, plant access, or account status was changed.`
      });
    }
    return user;
  }

  async getOptionsRoles(tenantId: string) {
    return this.repository.getOptionsRoles(tenantId);
  }

  async getOptionsPlants(tenantId: string) {
    return this.repository.getOptionsPlants(tenantId);
  }
}
