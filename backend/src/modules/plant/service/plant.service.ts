import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { PlantRepository } from "../repository/plant.repository";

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
    updates: Partial<{ name: string; address: string; state: string; district: string; status: "ACTIVE" | "INACTIVE" }>;
    ipAddress?: string;
  }) {
    const updated = await this.plantRepository.updatePlant(payload.tenantId, payload.plantId, payload.updates);
    if (updated.count === 0) {
      throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
    }

    await this.auditRepository.createLog({
      tenantId: payload.tenantId,
      userId: payload.userId,
      action: "PLANT_UPDATED",
      entityType: "plant",
      entityId: payload.plantId,
      ipAddress: payload.ipAddress,
      newValue: payload.updates
    });
  }
}