import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { PlantRepository, PlantUpdateInput } from "../repository/plant.repository";

export class PlantService {
  private readonly plantRepository = new PlantRepository();
  private readonly auditRepository = new AuditRepository();

  async createPlant(payload: {
    tenantId: string;
    createdByUserId: string;
    name: string;
    address: string;
    state: string;
    district: string;
    mobile?: string;
    latitude?: number | null;
    longitude?: number | null;
    timezone?: string | null;
    ipAddress?: string;
  }) {
    return this.plantRepository.createPlant(payload);
  }

  async listPlants(tenantId: string, userId?: string, roleName?: string) {
    return this.plantRepository.listPlantsByTenantId(tenantId, userId, roleName === "Owner");
  }

  async updatePlant(payload: {
    tenantId: string;
    plantId: string;
    userId: string;
    roleName?: string;
    updates: PlantUpdateInput;
    ipAddress?: string;
  }) {
    const responsibilityWasRequested = Object.prototype.hasOwnProperty.call(payload.updates, "responsibleUserId");
    if (responsibilityWasRequested && payload.roleName !== "Owner") {
      throw new AppError(
        "Only the account Owner can change plant responsibility",
        403,
        "PLANT_RESPONSIBILITY_FORBIDDEN"
      );
    }

    if (payload.roleName !== "Owner") {
      const access = await this.plantRepository.hasActivePlantAccess(payload.tenantId, payload.plantId, payload.userId);
      if (!access) {
        throw new AppError("You are not authorized to manage this plant", 403, "PLANT_ACCESS_FORBIDDEN");
      }
    }

    const updated = await this.plantRepository.updatePlant(
      payload.tenantId,
      payload.plantId,
      payload.updates,
      { userId: payload.userId, ipAddress: payload.ipAddress }
    );
    if (updated.count === 0) {
      throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
    }

    const responsibilityChanged =
      responsibilityWasRequested && updated.previousResponsibleUserId !== updated.plant.responsibleUserId;

    if (responsibilityChanged) {
      await this.auditRepository.createLog({
        tenantId: payload.tenantId,
        userId: payload.userId,
        plantId: payload.plantId,
        action: "PLANT_RESPONSIBLE_CHANGED",
        entityType: "plant",
        entityId: payload.plantId,
        ipAddress: payload.ipAddress,
        oldValue: { responsibleUserId: updated.previousResponsibleUserId },
        newValue: { responsibleUserId: updated.plant.responsibleUserId }
      });
    }

    const nonResponsibilityUpdates = { ...payload.updates };
    delete nonResponsibilityUpdates.responsibleUserId;

    if (Object.keys(nonResponsibilityUpdates).length > 0) {
      await this.auditRepository.createLog({
        tenantId: payload.tenantId,
        userId: payload.userId,
        plantId: payload.plantId,
        action: "PLANT_UPDATED",
        entityType: "plant",
        entityId: payload.plantId,
        ipAddress: payload.ipAddress,
        newValue: nonResponsibilityUpdates
      });
    }

    return updated.plant;
  }

  async setDefaultPlant(payload: {
    tenantId: string;
    plantId: string;
    userId: string;
    roleName?: string;
    ipAddress?: string;
  }) {
    if (payload.roleName !== "Owner") {
      throw new AppError(
        "Only the account Owner can change the default plant",
        403,
        "PLANT_DEFAULT_FORBIDDEN"
      );
    }

    return this.plantRepository.setDefaultPlant({
      tenantId: payload.tenantId,
      plantId: payload.plantId,
      userId: payload.userId,
      ipAddress: payload.ipAddress
    });
  }
}
