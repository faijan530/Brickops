import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { ProductionRepository } from "../repository/production.repository";
import { prisma } from "../../../core/prisma/client";

export class ProductionService {
  private readonly repo = new ProductionRepository();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string, code = "PLANT_ACCESS_FORBIDDEN") {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access production for this plant", 403, code);
    }
  }

  async list(tenantId: string, userId: string, page?: number, pageSize?: number, plantId?: string) {
    const userPlants = await this.repo.listUserPlants(tenantId, userId);
    if (plantId) this.ensurePlantAccess(userPlants, plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.list(tenantId, page, pageSize, plantId, scopedPlantIds);
  }

  async findById(tenantId: string, userId: string, id: string) {
    const row = await this.repo.findById(tenantId, id);
    if (!row) throw new AppError("Production not found", 404, "PRODUCTION_NOT_FOUND");
    const userPlants = await this.repo.listUserPlants(tenantId, userId);
    this.ensurePlantAccess(userPlants, row.plantId);
    return row;
  }

  async create(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    brickSizeId: string;
    productionDate: string;
    shift?: string;
    quantityProduced: number;
    notes?: string;
    recipeId?: string;
    recipeName?: string;
    recipeVersion?: number;
    idempotencyKey: string;
    ipAddress?: string;
    materialConsumptions: Array<{
      materialId: string;
      unitId: string;
      quantityConsumed: number;
      calculatedQuantity?: number;
      isOverridden?: boolean;
      overrideReason?: string;
    }>;
  }) {
    if (!input.materialConsumptions.length) {
      throw new AppError("At least one material consumption entry is required", 400, "PRODUCTION_CONSUMPTION_REQUIRED");
    }

    const duplicateMaterialIds = input.materialConsumptions
      .map((row) => row.materialId)
      .filter((id, index, list) => list.indexOf(id) !== index);
    if (duplicateMaterialIds.length > 0) {
      throw new AppError("Duplicate material rows are not allowed", 400, "PRODUCTION_DUPLICATE_MATERIAL");
    }
    if (input.materialConsumptions.some((row) => row.quantityConsumed <= 0)) {
      throw new AppError("Consumed quantity must be greater than zero", 400, "PRODUCTION_INVALID_CONSUMPTION_QTY");
    }
    if (input.materialConsumptions.some((row) => !row.unitId)) {
      throw new AppError("Unit is required for each material consumption entry", 400, "PRODUCTION_UNIT_REQUIRED");
    }
    for (const row of input.materialConsumptions) {
      const overridden = typeof row.calculatedQuantity === "number" ? row.calculatedQuantity !== row.quantityConsumed : !!row.isOverridden;
      if (overridden && row.overrideReason && row.overrideReason.trim().length < 3) {
        throw new AppError("Override reason must be at least 3 characters", 400, "PRODUCTION_OVERRIDE_REASON_INVALID");
      }
    }

    const [plant, brickSize] = await Promise.all([
      prisma.plant.findFirst({ where: { tenantId: input.tenantId, id: input.plantId, status: "ACTIVE", deletedAt: null } }),
      prisma.brickSize.findFirst({ where: { tenantId: input.tenantId, id: input.brickSizeId, status: "ACTIVE", deletedAt: null } })
    ]);
    if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
    if (!brickSize) throw new AppError("Brick size not found", 404, "BRICK_SIZE_NOT_FOUND");

    if (input.recipeId) {
      const recipe = await prisma.productionRecipe.findFirst({
        where: { tenantId: input.tenantId, id: input.recipeId, brickSizeId: input.brickSizeId, isActive: true, deletedAt: null },
        select: { id: true, name: true, version: true }
      });
      if (!recipe) throw new AppError("Recipe not found for selected brick size", 404, "PRODUCTION_RECIPE_NOT_FOUND");
      if (typeof input.recipeVersion === "number" && input.recipeVersion !== recipe.version) {
        throw new AppError("Recipe has changed since calculation. Recalculate before saving.", 409, "PRODUCTION_RECIPE_VERSION_CONFLICT");
      }
      input.recipeName = input.recipeName ?? recipe.name;
      input.recipeVersion = input.recipeVersion ?? recipe.version;
    }
    if (!input.idempotencyKey) throw new AppError("Idempotency key is required", 400, "PRODUCTION_IDEMPOTENCY_REQUIRED");
    if (new Date(input.productionDate).getTime() > Date.now()) {
      throw new AppError("Production date cannot be in the future", 400, "PRODUCTION_DATE_FUTURE");
    }

    const materials = await prisma.materialType.findMany({
      where: {
        tenantId: input.tenantId,
        id: { in: input.materialConsumptions.map((mc) => mc.materialId) },
        status: "ACTIVE",
        deletedAt: null
      },
      select: { id: true, unitId: true }
    });
    const materialById = new Map(materials.map((m) => [m.id, m]));
    for (const row of input.materialConsumptions) {
      const material = materialById.get(row.materialId);
      if (!material) throw new AppError(`Material not found or inactive: ${row.materialId}`, 404, "MATERIAL_NOT_FOUND");
      if (material.unitId !== row.unitId) throw new AppError("Invalid unit for selected material", 400, "PRODUCTION_UNIT_MISMATCH");
    }

    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, input.plantId);

    try {
      return await this.repo.createWithTransaction({
        tenantId: input.tenantId,
        plantId: input.plantId,
        brickSizeId: input.brickSizeId,
        productionDate: new Date(input.productionDate),
        shift: input.shift,
        quantityProduced: new Prisma.Decimal(input.quantityProduced),
        notes: input.notes,
        recipeId: input.recipeId,
        recipeName: input.recipeName,
        recipeVersion: input.recipeVersion,
        idempotencyKey: input.idempotencyKey,
        createdBy: input.userId,
        ipAddress: input.ipAddress,
        materialConsumptions: input.materialConsumptions.map((mc) => ({
          ...(typeof mc.calculatedQuantity === "number" && mc.calculatedQuantity !== mc.quantityConsumed
            ? { overrideActorId: input.userId, overrideTimestamp: new Date() }
            : mc.isOverridden
              ? { overrideActorId: input.userId, overrideTimestamp: new Date() }
              : {}),
          materialId: mc.materialId,
          unitId: mc.unitId,
          quantityConsumed: new Prisma.Decimal(mc.quantityConsumed),
          calculatedQuantity: typeof mc.calculatedQuantity === "number" ? new Prisma.Decimal(mc.calculatedQuantity) : undefined,
          isOverridden: typeof mc.isOverridden === "boolean"
            ? mc.isOverridden
            : (typeof mc.calculatedQuantity === "number" ? mc.calculatedQuantity !== mc.quantityConsumed : false),
          overrideReason: mc.overrideReason?.trim() || undefined
        }))
      });
    } catch (error: any) {
      if (error instanceof AppError) throw error;
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError("Duplicate material rows are not allowed", 400, "PRODUCTION_DUPLICATE_MATERIAL");
      }
      if (error.message.includes("Insufficient stock")) {
        throw new AppError(error.message, 400, "INSUFFICIENT_STOCK");
      }
      throw error;
    }
  }

  async previewCost(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    materialConsumptions: Array<{
      materialId: string;
      quantityConsumed: number;
      calculatedQuantity?: number;
      isOverridden?: boolean;
      overrideReason?: string;
    }>;
    quantityProduced: number;
  }) {
    if (!input.materialConsumptions.length) {
      throw new AppError("At least one material consumption entry is required", 400, "PRODUCTION_CONSUMPTION_REQUIRED");
    }
    const [plant, userPlants] = await Promise.all([
      prisma.plant.findFirst({ where: { tenantId: input.tenantId, id: input.plantId, status: "ACTIVE", deletedAt: null } }),
      this.repo.listUserPlants(input.tenantId, input.userId)
    ]);
    if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
    this.ensurePlantAccess(userPlants, input.plantId);

    return this.repo.previewCost({
      tenantId: input.tenantId,
      plantId: input.plantId,
      quantityProduced: new Prisma.Decimal(input.quantityProduced),
      materialConsumptions: input.materialConsumptions.map((mc) => ({
        materialId: mc.materialId,
        quantityConsumed: new Prisma.Decimal(mc.quantityConsumed),
        calculatedQuantity: typeof mc.calculatedQuantity === "number" ? new Prisma.Decimal(mc.calculatedQuantity) : undefined,
        isOverridden: mc.isOverridden,
        overrideReason: mc.overrideReason?.trim() || undefined
      }))
    });
  }
}
