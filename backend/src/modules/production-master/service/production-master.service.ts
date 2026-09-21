import { EntityStatus, Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import {
  assertOperationalPlantAccess,
  resolveOperationalPlantScope
} from "../../../shared/security/plant-scope";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { ProductionMasterRepository } from "../repository/production-master.repository";

type StatusValue = "ACTIVE" | "INACTIVE";

export class ProductionMasterService {
  private readonly repo = new ProductionMasterRepository();
  private readonly audit = new AuditRepository();

  private async accessiblePlant(
    tenantId: string,
    userId: string,
    plantId: string,
    requireActive: boolean
  ) {
    const plant = await this.repo.findPlant(tenantId, plantId);
    if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");

    const scope = await resolveOperationalPlantScope(tenantId, userId);
    assertOperationalPlantAccess(scope, plantId);

    if (requireActive && plant.status !== EntityStatus.ACTIVE) {
      throw new AppError(
        "Production masters can only be created or activated for an active plant",
        400,
        "PRODUCTION_MASTER_PLANT_INACTIVE"
      );
    }

    return { plant, scope };
  }

  private duplicateError(error: unknown, entity: "machine" | "shift") {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      if (entity === "machine") {
        throw new AppError(
          "Machine name or code already exists for this plant",
          409,
          "PRODUCTION_MACHINE_DUPLICATE"
        );
      }
      throw new AppError(
        "Shift name already exists for this plant",
        409,
        "PRODUCTION_SHIFT_DUPLICATE"
      );
    }
    throw error;
  }

  async listSupervisorOptions(input: {
    tenantId: string;
    userId: string;
    plantId: string;
  }) {
    await this.accessiblePlant(input.tenantId, input.userId, input.plantId, true);
    return this.repo.listSupervisorOptions(input.tenantId, input.plantId);
  }

  async listMachines(input: {
    tenantId: string;
    userId: string;
    plantId?: string;
    status?: StatusValue;
  }) {
    if (input.plantId) {
      await this.accessiblePlant(input.tenantId, input.userId, input.plantId, false);
      return this.repo.listMachines({
        tenantId: input.tenantId,
        plantId: input.plantId,
        status: input.status as EntityStatus | undefined
      });
    }

    const scope = await resolveOperationalPlantScope(input.tenantId, input.userId);
    return this.repo.listMachines({
      tenantId: input.tenantId,
      plantIds: scope.allPlants ? undefined : scope.plantIds,
      status: input.status as EntityStatus | undefined
    });
  }

  async createMachine(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    name: string;
    code?: string;
    ipAddress?: string;
  }) {
    await this.accessiblePlant(input.tenantId, input.userId, input.plantId, true);
    try {
      const machine = await this.repo.createMachine({
        tenantId: input.tenantId,
        plantId: input.plantId,
        name: input.name.trim(),
        code: input.code?.trim().toUpperCase() || null
      });
      await this.audit.createLog({
        tenantId: input.tenantId,
        userId: input.userId,
        plantId: input.plantId,
        action: "PRODUCTION_MACHINE_CREATED",
        entityType: "production_machine",
        entityId: machine.id,
        newValue: machine,
        ipAddress: input.ipAddress
      });
      return machine;
    } catch (error) {
      return this.duplicateError(error, "machine");
    }
  }

  async updateMachine(input: {
    tenantId: string;
    userId: string;
    id: string;
    updates: { name?: string; code?: string | null; status?: StatusValue };
    ipAddress?: string;
  }) {
    const current = await this.repo.findMachineById(input.tenantId, input.id);
    if (!current) {
      throw new AppError("Machine not found", 404, "PRODUCTION_MACHINE_NOT_FOUND");
    }

    await this.accessiblePlant(
      input.tenantId,
      input.userId,
      current.plantId,
      input.updates.status === "ACTIVE"
    );

    const updates = {
      ...input.updates,
      ...(input.updates.name !== undefined ? { name: input.updates.name.trim() } : {}),
      ...(input.updates.code !== undefined
        ? { code: input.updates.code?.trim().toUpperCase() || null }
        : {})
    };

    try {
      const result = await this.repo.updateMachine(input.tenantId, input.id, updates);
      if (!result.count) {
        throw new AppError("Machine not found", 404, "PRODUCTION_MACHINE_NOT_FOUND");
      }
      const updated = await this.repo.findMachineById(input.tenantId, input.id);
      await this.audit.createLog({
        tenantId: input.tenantId,
        userId: input.userId,
        plantId: current.plantId,
        action: input.updates.status === "INACTIVE"
          ? "PRODUCTION_MACHINE_INACTIVATED"
          : "PRODUCTION_MACHINE_UPDATED",
        entityType: "production_machine",
        entityId: input.id,
        oldValue: current,
        newValue: updated ?? updates,
        ipAddress: input.ipAddress
      });
      return updated;
    } catch (error) {
      return this.duplicateError(error, "machine");
    }
  }

  async listShifts(input: {
    tenantId: string;
    userId: string;
    plantId?: string;
    status?: StatusValue;
  }) {
    if (input.plantId) {
      await this.accessiblePlant(input.tenantId, input.userId, input.plantId, false);
      return this.repo.listShifts({
        tenantId: input.tenantId,
        plantId: input.plantId,
        status: input.status as EntityStatus | undefined
      });
    }

    const scope = await resolveOperationalPlantScope(input.tenantId, input.userId);
    return this.repo.listShifts({
      tenantId: input.tenantId,
      plantIds: scope.allPlants ? undefined : scope.plantIds,
      status: input.status as EntityStatus | undefined
    });
  }

  async createShift(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    name: string;
    startTime?: string;
    endTime?: string;
    ipAddress?: string;
  }) {
    await this.accessiblePlant(input.tenantId, input.userId, input.plantId, true);
    try {
      const shift = await this.repo.createShift({
        tenantId: input.tenantId,
        plantId: input.plantId,
        name: input.name.trim(),
        startTime: input.startTime?.trim() || null,
        endTime: input.endTime?.trim() || null
      });
      await this.audit.createLog({
        tenantId: input.tenantId,
        userId: input.userId,
        plantId: input.plantId,
        action: "PRODUCTION_SHIFT_CREATED",
        entityType: "production_shift",
        entityId: shift.id,
        newValue: shift,
        ipAddress: input.ipAddress
      });
      return shift;
    } catch (error) {
      return this.duplicateError(error, "shift");
    }
  }

  async updateShift(input: {
    tenantId: string;
    userId: string;
    id: string;
    updates: {
      name?: string;
      startTime?: string | null;
      endTime?: string | null;
      status?: StatusValue;
    };
    ipAddress?: string;
  }) {
    const current = await this.repo.findShiftById(input.tenantId, input.id);
    if (!current) {
      throw new AppError("Shift not found", 404, "PRODUCTION_SHIFT_NOT_FOUND");
    }

    await this.accessiblePlant(
      input.tenantId,
      input.userId,
      current.plantId,
      input.updates.status === "ACTIVE"
    );

    const updates = {
      ...input.updates,
      ...(input.updates.name !== undefined ? { name: input.updates.name.trim() } : {}),
      ...(input.updates.startTime !== undefined
        ? { startTime: input.updates.startTime?.trim() || null }
        : {}),
      ...(input.updates.endTime !== undefined
        ? { endTime: input.updates.endTime?.trim() || null }
        : {})
    };

    try {
      const result = await this.repo.updateShift(input.tenantId, input.id, updates);
      if (!result.count) {
        throw new AppError("Shift not found", 404, "PRODUCTION_SHIFT_NOT_FOUND");
      }
      const updated = await this.repo.findShiftById(input.tenantId, input.id);
      await this.audit.createLog({
        tenantId: input.tenantId,
        userId: input.userId,
        plantId: current.plantId,
        action: input.updates.status === "INACTIVE"
          ? "PRODUCTION_SHIFT_INACTIVATED"
          : "PRODUCTION_SHIFT_UPDATED",
        entityType: "production_shift",
        entityId: input.id,
        oldValue: current,
        newValue: updated ?? updates,
        ipAddress: input.ipAddress
      });
      return updated;
    } catch (error) {
      return this.duplicateError(error, "shift");
    }
  }
}
