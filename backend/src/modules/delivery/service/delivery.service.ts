import { AppError } from "../../../core/exceptions/app-error";
import { DeliveryRepository } from "../repository/delivery.repository";

export class DeliveryService {
  private readonly repo = new DeliveryRepository();
  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access delivery for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async create(input: {
    tenantId: string;
    userId: string;
    dispatchId: string;
    deliveredAt: string;
    deliveryPhotoUrl?: string;
    idempotencyKey: string;
    ipAddress?: string;
  }) {
    try {
      const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
      const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
      const dispatch = await this.repo.findDispatchScoped({
        tenantId: input.tenantId,
        dispatchId: input.dispatchId,
        plantIds: scopedPlantIds
      });
      if (!dispatch) throw new AppError("Dispatch not found", 404, "DISPATCH_NOT_FOUND");
      this.ensurePlantAccess(userPlants, dispatch.plantId);
      return await this.repo.create({ ...input, deliveredAt: new Date(input.deliveredAt) });
    } catch (error: any) {
      if (error.message?.includes("Dispatch not found")) throw new AppError(error.message, 404, "DISPATCH_NOT_FOUND");
      if (error.message?.includes("Dispatch must be in transit")) throw new AppError(error.message, 400, "DELIVERY_DISPATCH_STATE_INVALID");
      if (error.message?.includes("Delivery already confirmed")) throw new AppError(error.message, 409, "DELIVERY_DUPLICATE_CONFIRMATION");
      throw error;
    }
  }

  async list(input: {
    tenantId: string;
    userId: string;
    plantId?: string;
    saleId?: string;
    dispatchId?: string;
    deliveredBy?: string;
    search?: string;
    deliveredAtFrom?: string;
    deliveredAtTo?: string;
    page?: number;
    pageSize?: number;
  }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.list({ ...input, plantIds: scopedPlantIds });
  }

  async getById(input: { tenantId: string; userId: string; deliveryId: string }) {
    const row = (await this.repo.findById(input.tenantId, input.deliveryId)) as any;
    if (!row) throw new AppError("Delivery not found", 404, "DELIVERY_NOT_FOUND");
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, row.dispatch.plantId);
    return row;
  }

}
