import { ProductionLedgerRepository } from "../repository/production-ledger.repository";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { Prisma, ProductionLedgerType } from "@prisma/client";

export class ProductionLedgerService {
  private readonly repo = new ProductionLedgerRepository();

  private async listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access production ledger for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async list(input: {
    tenantId: string;
    userId: string;
    page?: number;
    pageSize?: number;
    plantId?: string;
    brickSizeId?: string;
    ledgerType?: ProductionLedgerType;
    search?: string;
  }) {
    const userPlants = await this.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    const referenceId = input.search && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.search) ? input.search : undefined;
    const searchTerm = referenceId ? undefined : input.search;
    return this.repo.list({ ...input, search: searchTerm, plantIds: scopedPlantIds, referenceId });
  }

  async createAdjustment(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    brickSizeId: string;
    adjustmentType: "INCREMENT" | "DECREMENT";
    quantity: number;
    reason: string;
    notes?: string;
    idempotencyKey: string;
    ipAddress?: string;
  }) {
    if (!input.idempotencyKey) {
      throw new AppError("Idempotency key is required", 400, "FG_ADJUSTMENT_IDEMPOTENCY_REQUIRED");
    }

    const [plant, brickSize, userPlants] = await Promise.all([
      prisma.plant.findFirst({ where: { tenantId: input.tenantId, id: input.plantId, status: "ACTIVE", deletedAt: null } }),
      prisma.brickSize.findFirst({ where: { tenantId: input.tenantId, id: input.brickSizeId, status: "ACTIVE", deletedAt: null } }),
      this.listUserPlants(input.tenantId, input.userId)
    ]);

    if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
    if (!brickSize) throw new AppError("Brick size not found", 404, "BRICK_SIZE_NOT_FOUND");
    this.ensurePlantAccess(userPlants, input.plantId);

    try {
      return await this.repo.createAdjustment({
        tenantId: input.tenantId,
        plantId: input.plantId,
        brickSizeId: input.brickSizeId,
        adjustmentType: input.adjustmentType,
        quantity: new Prisma.Decimal(input.quantity),
        reason: input.reason,
        notes: input.notes,
        idempotencyKey: input.idempotencyKey,
        createdBy: input.userId,
        ipAddress: input.ipAddress
      });
    } catch (error: any) {
      if (error.message.includes("Insufficient finished goods stock")) {
        throw new AppError(error.message, 400, "INSUFFICIENT_FINISHED_STOCK");
      }
      throw error;
    }
  }
}
