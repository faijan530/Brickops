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
    ipAddress?: string;
  }) {
    const plant = await this.plantRepository.createPlant(payload);

    await this.auditRepository.createLog({
      tenantId: payload.tenantId,
      userId: payload.createdByUserId,
      plantId: plant.id,
      action: "PLANT_CREATED",
      entityType: "plant",
      entityId: plant.id,
      ipAddress: payload.ipAddress,
      newValue: plant
    });

    return plant;
  }

  async listPlants(tenantId: string) {
    return this.plantRepository.listPlantsByTenantId(tenantId);
  }

  async updatePlant(payload: {
    tenantId: string;
    plantId: string;
    userId: string;
    updates: PlantUpdateInput;
    ipAddress?: string;
  }) {
    const updated = await this.plantRepository.updatePlant(payload.tenantId, payload.plantId, payload.updates);
    if (updated.count === 0) {
      throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
    }

    const responsibilityWasRequested = Object.prototype.hasOwnProperty.call(payload.updates, "responsibleUserId");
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
}
