import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import { assertOperationalPlantAccess, resolveOperationalPlantScope } from "../../../shared/security/plant-scope";
import { ProductionRepository, type ListProductionFilters } from "../repository/production.repository";
import { parseDashboardLocalDate } from "../../dashboard/utils/dashboard-period";
import { prisma } from "../../../core/prisma/client";

export class ProductionService {
  private readonly repo = new ProductionRepository();

  private ensurePlantAccess(scope: Awaited<ReturnType<typeof resolveOperationalPlantScope>>, plantId: string, code = "PLANT_ACCESS_FORBIDDEN") {
    try {
      assertOperationalPlantAccess(scope, plantId, "You are not authorized to access production for this plant");
    } catch (error) {
      if (error instanceof AppError && code !== "PLANT_ACCESS_FORBIDDEN") {
        throw new AppError("You are not authorized to access production for this plant", 403, code);
      }
      throw error;
    }
  }

  async list(tenantId: string, userId: string, input: {
    page?: number;
    pageSize?: number;
    plantId?: string;
    dateFrom?: string;
    dateTo?: string;
    brickSizeId?: string;
    recipeId?: string;
    machineId?: string;
    shiftId?: string;
    legacyShift?: string;
    supervisorUserId?: string;
    status?: "POSTED" | "REVERSED";
    hasMaterialOverride?: boolean;
  }) {
    const plantScope = await resolveOperationalPlantScope(tenantId, userId);
    if (input.plantId) this.ensurePlantAccess(plantScope, input.plantId);

    let from: Date | undefined;
    let toExclusive: Date | undefined;
    if (input.dateFrom) from = parseDashboardLocalDate(input.dateFrom);
    if (input.dateTo) {
      const to = parseDashboardLocalDate(input.dateTo);
      toExclusive = new Date(to.getTime() + 24 * 60 * 60 * 1000);
    }
    if (from && toExclusive && from.getTime() >= toExclusive.getTime()) {
      throw new AppError("dateFrom cannot be after dateTo", 400, "PRODUCTION_HISTORY_RANGE_INVALID");
    }
    if (from && toExclusive && (toExclusive.getTime() - from.getTime()) / 86400000 > 366) {
      throw new AppError("Production history range cannot exceed 366 days", 400, "PRODUCTION_HISTORY_RANGE_TOO_LARGE");
    }

    const filters: ListProductionFilters = {
      ...input,
      plantIds: plantScope.allPlants ? undefined : plantScope.plantIds,
      from,
      toExclusive,
      status: input.status,
      hasMaterialOverride: input.hasMaterialOverride
    };
    return this.repo.list(tenantId, filters);
  }

  async findById(tenantId: string, userId: string, id: string) {
    const row = await this.repo.findById(tenantId, id);
    if (!row) throw new AppError("Production not found", 404, "PRODUCTION_NOT_FOUND");
    const plantScope = await resolveOperationalPlantScope(tenantId, userId);
    this.ensurePlantAccess(plantScope, row.plantId);
    return row;
  }

  async reverse(input: {
    tenantId: string;
    userId: string;
    productionId: string;
    reason: string;
    idempotencyKey: string;
    ipAddress?: string;
  }) {
    await this.findById(input.tenantId, input.userId, input.productionId);
    return this.repo.reverse(input);
  }

  async getCost(tenantId: string, userId: string, id: string) {
    const production = await this.findById(tenantId, userId, id);
    const snapshot = production.costSnapshot;
    if (!snapshot) {
      return {
        productionId: production.id,
        status: "UNAVAILABLE",
        calculationVersion: null,
        coverage: "NO_SNAPSHOT",
        totalMaterialCost: null,
        labourCost: null,
        directExpenseCost: null,
        totalDirectCost: null,
        costPerBrick: null,
        materialBreakdown: null,
        labourBreakdown: null,
        directExpenseBreakdown: null
      };
    }

    const calculationVersion = snapshot.calculationVersion ?? 1;
    const totalDirectCost = snapshot.totalDirectCost ?? snapshot.totalMaterialCost;
    const directCostPerBrick = snapshot.directCostPerBrick ?? snapshot.costPerBrick;
    const legacy = calculationVersion < 2;

    return {
      productionId: production.id,
      status: legacy ? "LEGACY_PARTIAL" : "PARTIAL",
      calculationVersion,
      coverage: snapshot.costCoverage ?? "LEGACY_MATERIAL_ONLY",
      totalMaterialCost: snapshot.totalMaterialCost.toString(),
      labourCost: snapshot.labourCost?.toString() ?? (legacy ? null : "0"),
      directExpenseCost: snapshot.directExpenseCost?.toString() ?? null,
      totalDirectCost: totalDirectCost.toString(),
      costPerBrick: directCostPerBrick.toString(),
      materialBreakdown: snapshot.materialBreakdown,
      labourBreakdown: snapshot.labourBreakdown,
      directExpenseBreakdown: snapshot.directExpenseBreakdown,
      directExpensePolicy: "EXPLICIT_LINK_ONLY_NOT_AVAILABLE"
    };
  }

  async create(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    brickSizeId: string;
    productionDate: string;
    shift?: string;
    machineId?: string;
    shiftId?: string;
    supervisorUserId?: string;
    plannedQuantity?: number;
    correctionOfProductionId?: string;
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

    const [plant, brickSize, plantScope] = await Promise.all([
      prisma.plant.findFirst({ where: { tenantId: input.tenantId, id: input.plantId, status: "ACTIVE", deletedAt: null } }),
      prisma.brickSize.findFirst({ where: { tenantId: input.tenantId, id: input.brickSizeId, status: "ACTIVE", deletedAt: null } }),
      resolveOperationalPlantScope(input.tenantId, input.userId)
    ]);
    if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
    if (!brickSize) throw new AppError("Brick size not found", 404, "BRICK_SIZE_NOT_FOUND");
    this.ensurePlantAccess(plantScope, input.plantId);

    const [machine, structuredShift, supervisor] = await Promise.all([
      input.machineId
        ? prisma.productionMachine.findFirst({
            where: {
              tenantId: input.tenantId,
              id: input.machineId,
              plantId: input.plantId,
              status: "ACTIVE",
              deletedAt: null
            },
            select: { id: true, name: true }
          })
        : Promise.resolve(null),
      input.shiftId
        ? prisma.productionShift.findFirst({
            where: {
              tenantId: input.tenantId,
              id: input.shiftId,
              plantId: input.plantId,
              status: "ACTIVE",
              deletedAt: null
            },
            select: { id: true, name: true }
          })
        : Promise.resolve(null),
      input.supervisorUserId
        ? prisma.user.findFirst({
            where: {
              tenantId: input.tenantId,
              id: input.supervisorUserId,
              status: "ACTIVE",
              deletedAt: null
            },
            select: { id: true, fullName: true }
          })
        : Promise.resolve(null)
    ]);

    if (input.machineId && !machine) {
      throw new AppError(
        "Machine is not active for the selected plant",
        400,
        "PRODUCTION_MACHINE_INVALID"
      );
    }
    if (input.shiftId && !structuredShift) {
      throw new AppError(
        "Shift is not active for the selected plant",
        400,
        "PRODUCTION_SHIFT_INVALID"
      );
    }
    if (input.supervisorUserId) {
      if (!supervisor) {
        throw new AppError(
          "Supervisor is not an active user in this tenant",
          400,
          "PRODUCTION_SUPERVISOR_INVALID"
        );
      }
      const supervisorScope = await resolveOperationalPlantScope(
        input.tenantId,
        input.supervisorUserId
      );
      try {
        assertOperationalPlantAccess(
          supervisorScope,
          input.plantId,
          "Supervisor is not assigned to the selected plant"
        );
      } catch (error) {
        if (error instanceof AppError) {
          throw new AppError(
            "Supervisor is not assigned to the selected plant",
            400,
            "PRODUCTION_SUPERVISOR_PLANT_INVALID"
          );
        }
        throw error;
      }
    }

    if (input.correctionOfProductionId) {
      const source = await prisma.production.findFirst({
        where: {
          tenantId: input.tenantId,
          id: input.correctionOfProductionId,
          plantId: input.plantId
        },
        select: {
          id: true,
          status: true
        }
      });
      if (!source) {
        throw new AppError(
          "Original production for correction was not found in the selected plant",
          404,
          "PRODUCTION_CORRECTION_SOURCE_NOT_FOUND"
        );
      }
      if (source.status !== "REVERSED") {
        throw new AppError(
          "Production must be reversed before creating a corrected entry",
          409,
          "PRODUCTION_CORRECTION_SOURCE_NOT_REVERSED"
        );
      }
    }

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

    const hasOverride = input.materialConsumptions.some((row) =>
      typeof row.calculatedQuantity === "number"
        ? row.calculatedQuantity !== row.quantityConsumed
        : Boolean(row.isOverridden)
    );

    try {
      const result = await this.repo.createWithTransaction({
        tenantId: input.tenantId,
        plantId: input.plantId,
        brickSizeId: input.brickSizeId,
        productionDate: new Date(input.productionDate),
        shift: input.shift,
        machineId: machine?.id,
        machineName: machine?.name,
        shiftId: structuredShift?.id,
        shiftName: structuredShift?.name,
        supervisorUserId: supervisor?.id,
        supervisorName: supervisor?.fullName,
        plannedQuantity: typeof input.plannedQuantity === "number"
          ? new Prisma.Decimal(input.plannedQuantity)
          : undefined,
        correctionOfProductionId: input.correctionOfProductionId,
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

      if (!result.reused) {
        await businessNotificationHooks.productionRecorded({
          tenantId: input.tenantId,
          actorUserId: input.userId,
          plantId: input.plantId,
          productionId: result.production.id,
          quantity: result.production.quantityProduced
        });
        if (hasOverride) {
          await businessNotificationHooks.productionOverrideRecorded({
            tenantId: input.tenantId,
            actorUserId: input.userId,
            plantId: input.plantId,
            productionId: result.production.id
          });
        }
      }
      return result;
    } catch (error: any) {
      if (error instanceof AppError) throw error;
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const target = Array.isArray(error.meta?.target)
          ? (error.meta?.target as string[])
          : typeof error.meta?.target === "string"
            ? [error.meta.target]
            : [];
        if (target.includes("correctionOfProductionId")) {
          throw new AppError(
            "A corrected production already exists for this original entry",
            409,
            "PRODUCTION_CORRECTION_ALREADY_EXISTS"
          );
        }
        throw new AppError("Duplicate production data violates a unique constraint", 409, "PRODUCTION_DUPLICATE");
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
    const [plant, plantScope] = await Promise.all([
      prisma.plant.findFirst({ where: { tenantId: input.tenantId, id: input.plantId, status: "ACTIVE", deletedAt: null } }),
      resolveOperationalPlantScope(input.tenantId, input.userId)
    ]);
    if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
    this.ensurePlantAccess(plantScope, input.plantId);

    return this.repo.previewCost({
      tenantId: input.tenantId,
      plantId: input.plantId,
      quantityProduced: new Prisma.Decimal(input.quantityProduced),
      materialConsumptions: input.materialConsumptions.map((mc) => ({
        materialId: mc.materialId,
        quantityConsumed: mc.quantityConsumed,
        calculatedQuantity: typeof mc.calculatedQuantity === "number" ? mc.calculatedQuantity : undefined,
        isOverridden: mc.isOverridden,
        overrideReason: mc.overrideReason?.trim() || undefined
      }))
    });
  }
}
