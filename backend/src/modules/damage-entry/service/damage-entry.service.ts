import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import { DamageEntryRepository } from "../repository/damage-entry.repository";
import { prisma } from "../../../core/prisma/client";

export class DamageEntryService {
  private readonly repo = new DamageEntryRepository();
  private readonly canonicalReasonMap: Record<string, "DRYING_DAMAGE" | "RAIN_DAMAGE" | "PRODUCTION_DEFECT" | "TRANSPORT_DAMAGE" | "OTHER"> = {
    DRYING_DAMAGE: "DRYING_DAMAGE",
    RAIN_DAMAGE: "RAIN_DAMAGE",
    PRODUCTION_DEFECT: "PRODUCTION_DEFECT",
    TRANSPORT_DAMAGE: "TRANSPORT_DAMAGE",
    OTHER: "OTHER",
    HANDLING_DAMAGE: "TRANSPORT_DAMAGE",
    WEATHER_DAMAGE: "RAIN_DAMAGE",
    QUALITY_REJECT: "PRODUCTION_DEFECT"
  };

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string, code = "PLANT_ACCESS_FORBIDDEN") {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access damage entries for this plant", 403, code);
    }
  }

  async create(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    brickSizeId: string;
    quantity: number;
    reason: string;
    notes?: string;
    idempotencyKey: string;
    ipAddress?: string;
  }) {
    const normalizedReason = this.canonicalReasonMap[input.reason] ?? "OTHER";
    if (normalizedReason === "OTHER" && !input.notes?.trim()) {
      throw new AppError("Notes are required when reason is OTHER", 400, "DAMAGE_REASON_OTHER_NOTES_REQUIRED");
    }

    const [plant, brickSize] = await Promise.all([
      prisma.plant.findFirst({ where: { tenantId: input.tenantId, id: input.plantId, status: "ACTIVE", deletedAt: null } }),
      prisma.brickSize.findFirst({ where: { tenantId: input.tenantId, id: input.brickSizeId, status: "ACTIVE", deletedAt: null } })
    ]);

    if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
    if (!brickSize) throw new AppError("Brick size not found", 404, "BRICK_SIZE_NOT_FOUND");
    if (!input.idempotencyKey) throw new AppError("Idempotency key is required", 400, "DAMAGE_ENTRY_IDEMPOTENCY_REQUIRED");

    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, input.plantId);

    try {
      return await this.repo.create({
        tenantId: input.tenantId,
        plantId: input.plantId,
        brickSizeId: input.brickSizeId,
        quantity: new Prisma.Decimal(input.quantity),
        reason: normalizedReason,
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
