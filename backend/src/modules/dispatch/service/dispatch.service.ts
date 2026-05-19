import { DispatchStatus } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { DispatchRepository } from "../repository/dispatch.repository";

export class DispatchService {
  private readonly repo = new DispatchRepository();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access dispatch for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async create(input: { tenantId: string; userId: string; saleId: string; vehicleNumber: string; driverName: string; driverPhone?: string; dispatchDate: string; loadingNotes?: string; idempotencyKey: string; ipAddress?: string }) {
    try {
      const [plants, sale] = await Promise.all([
        this.repo.listUserPlants(input.tenantId, input.userId),
        this.repo.findSaleById(input.tenantId, input.saleId)
      ]);
      if (!sale) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
      this.ensurePlantAccess(plants, sale.plantId);
      const result = await this.repo.create({ ...input, dispatchDate: new Date(input.dispatchDate) });
      return result;
    } catch (error: any) {
      if (error.message?.includes("Sale must be CONFIRMED")) throw new AppError(error.message, 400, "DISPATCH_SALE_STATE_INVALID");
      if (error.message?.includes("Sale not found")) throw new AppError(error.message, 404, "SALE_NOT_FOUND");
      throw error;
    }
  }

  async list(input: {
    tenantId: string;
    userId: string;
    plantId?: string;
    saleId?: string;
    vehicleSearch?: string;
    driverSearch?: string;
    dispatchDateFrom?: string;
    dispatchDateTo?: string;
    dispatchStatus?: DispatchStatus;
    page?: number;
    pageSize?: number;
  }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.list({ ...input, plantIds: scopedPlantIds });
  }

  async getById(input: { tenantId: string; userId: string; dispatchId: string }) {
    const row = await this.repo.findById(input.tenantId, input.dispatchId);
    if (!row) throw new AppError("Dispatch not found", 404, "DISPATCH_NOT_FOUND");
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (userPlants.length > 0 && !userPlants.some((entry) => entry.plantId === row.plantId)) {
      throw new AppError("Dispatch not found", 404, "DISPATCH_NOT_FOUND");
    }
    return row;
  }

  async updateStatus(input: {
    tenantId: string;
    userId: string;
    dispatchId: string;
    dispatchStatus: DispatchStatus;
    idempotencyKey: string;
    expectedStatusVersion?: number;
    ipAddress?: string;
  }) {
    try {
      const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
      const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
      const dispatch = await this.repo.findPlantScopedById({
        tenantId: input.tenantId,
        dispatchId: input.dispatchId,
        plantIds: scopedPlantIds
      });
      if (!dispatch) throw new AppError("Dispatch not found", 404, "DISPATCH_NOT_FOUND");
      this.ensurePlantAccess(userPlants, dispatch.plantId);

      const row = await this.repo.updateStatus(input);
      if (!row) throw new AppError("Dispatch not found", 404, "DISPATCH_NOT_FOUND");
      return row;
    } catch (error: any) {
      if (error.message?.startsWith("Invalid dispatch transition")) throw new AppError(error.message, 400, "DISPATCH_STATUS_INVALID_TRANSITION");
      throw error;
    }
  }
}
