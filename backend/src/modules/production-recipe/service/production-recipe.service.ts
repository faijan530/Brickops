import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { createHash } from "crypto";
import { DECIMAL_POLICY } from "../../../shared/utils/decimal-policy";

export class ProductionRecipeService {
  async list(input: {
    tenantId: string;
    page?: number;
    pageSize?: number;
    search?: string;
    brickSizeId?: string;
    isDefault?: boolean;
    isActive?: boolean;
  }) {
    const where: Prisma.ProductionRecipeWhereInput = {
      tenantId: input.tenantId,
      deletedAt: null,
      ...(input.brickSizeId ? { brickSizeId: input.brickSizeId } : {}),
      ...(typeof input.isDefault === "boolean" ? { isDefault: input.isDefault } : {}),
      ...(typeof input.isActive === "boolean" ? { isActive: input.isActive } : {}),
      ...(input.search
        ? {
            OR: [
              { name: { contains: input.search, mode: "insensitive" } },
              { brickSize: { name: { contains: input.search, mode: "insensitive" } } }
            ]
          }
        : {})
    };

    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 20;
    const [items, total] = await Promise.all([
      prisma.productionRecipe.findMany({
        where,
        include: {
          brickSize: true,
          materials: {
            include: {
              material: { include: { unit: true } },
              unit: true
            }
          }
        },
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.productionRecipe.count({ where })
    ]);

    return {
      items,
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    };
  }

  async findById(tenantId: string, recipeId: string) {
    const recipe = await prisma.productionRecipe.findFirst({
      where: { tenantId, id: recipeId, deletedAt: null },
      include: {
        brickSize: true,
        materials: {
          include: {
            material: { include: { unit: true } },
            unit: true
          }
        }
      }
    });
    if (!recipe) throw new AppError("Recipe not found", 404, "PRODUCTION_RECIPE_NOT_FOUND");
    return recipe;
  }

  async create(input: {
    tenantId: string;
    createdBy: string;
    name: string;
    brickSizeId: string;
    isDefault: boolean;
    isActive: boolean;
    idempotencyKey?: string;
    materials: Array<{ materialId: string; unitId: string; consumptionPerUnit: number }>;
    ipAddress?: string;
  }) {
    this.validateUniqueMaterials(input.materials);

    const normalizedMaterials = await this.assertMaterialsAndNormalize(input.tenantId, input.materials);
    const brick = await prisma.brickSize.findFirst({ where: { tenantId: input.tenantId, id: input.brickSizeId, status: "ACTIVE", deletedAt: null } });
    if (!brick) throw new AppError("Brick size not found", 404, "BRICK_SIZE_NOT_FOUND");
    if (input.isDefault && !input.isActive) {
      throw new AppError("Default recipe must be active", 400, "PRODUCTION_RECIPE_DEFAULT_INACTIVE");
    }

    try {
      return await prisma.$transaction(async (tx) => {
      const requestHash = this.requestHash(input);
      if (input.idempotencyKey) {
        const previous = await tx.productionRecipeIdempotency.findFirst({
          where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey }
        });
        if (previous) {
          if (previous.requestHash !== requestHash || previous.operation !== "CREATE") {
            throw new AppError("Idempotency key already used with different payload", 409, "IDEMPOTENCY_CONFLICT");
          }
          if (previous.recipeId) {
            const existingRecipe = await tx.productionRecipe.findFirst({
              where: { tenantId: input.tenantId, id: previous.recipeId, deletedAt: null },
              include: { materials: true }
            });
            if (existingRecipe) return existingRecipe;
          }
        }
      }

      if (input.isDefault) {
        const lockKey = `prod-recipe-default:${input.tenantId}:${input.brickSizeId}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
        await tx.productionRecipe.updateMany({
          where: {
            tenantId: input.tenantId,
            brickSizeId: input.brickSizeId,
            isDefault: true,
            deletedAt: null
          },
          data: { isDefault: false }
        });
      }

      const created = await tx.productionRecipe.create({
        data: {
          tenantId: input.tenantId,
          createdBy: input.createdBy,
          name: input.name,
          brickSizeId: input.brickSizeId,
          isDefault: input.isDefault,
          isActive: input.isActive,
          materials: {
            create: normalizedMaterials.map((row) => ({
              tenantId: input.tenantId,
              materialId: row.materialId,
              unitId: row.unitId,
              consumptionPerUnit: new Prisma.Decimal(row.consumptionPerUnit)
            }))
          }
        },
        include: {
          materials: true
        }
      });

      if (input.idempotencyKey) {
        await tx.productionRecipeIdempotency.create({
          data: {
            tenantId: input.tenantId,
            recipeId: created.id,
            idempotencyKey: input.idempotencyKey,
            operation: "CREATE",
            requestHash,
            createdBy: input.createdBy
          }
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.createdBy,
          action: "PRODUCTION_RECIPE_CREATED",
          entityType: "production_recipe",
          entityId: created.id,
          newValue: created as never,
          ipAddress: input.ipAddress
        }
      });

        return created;
      }, { maxWait: 10000, timeout: 20000 });
    } catch (error: any) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError("Another default recipe already exists for this brick size. Refresh and try again.", 409, "PRODUCTION_RECIPE_DEFAULT_CONFLICT");
      }
      throw error;
    }
  }

  async update(input: {
    tenantId: string;
    recipeId: string;
    userId: string;
    name?: string;
    isDefault?: boolean;
    isActive?: boolean;
    version?: number;
    idempotencyKey?: string;
    materials?: Array<{ materialId: string; unitId: string; consumptionPerUnit: number }>;
    ipAddress?: string;
  }) {
    if (input.materials) {
      this.validateUniqueMaterials(input.materials);
    }

    try {
      return await prisma.$transaction(async (tx) => {
      const recipe = await tx.productionRecipe.findFirst({ where: { id: input.recipeId, tenantId: input.tenantId, deletedAt: null } });
      if (!recipe) throw new AppError("Recipe not found", 404, "PRODUCTION_RECIPE_NOT_FOUND");
      const normalizedMaterials = input.materials
        ? await this.assertMaterialsAndNormalize(input.tenantId, input.materials)
        : undefined;
      if (typeof input.version === "number" && input.version !== recipe.version) {
        throw new AppError("Recipe was updated by another user. Refresh and retry.", 409, "PRODUCTION_RECIPE_STALE_VERSION");
      }
      if (input.isDefault === true && input.isActive === false) {
        throw new AppError("Default recipe must be active", 400, "PRODUCTION_RECIPE_DEFAULT_INACTIVE");
      }
      if (recipe.isDefault && input.isActive === false) {
        throw new AppError("Default recipe cannot be deactivated. Assign another default first.", 409, "PRODUCTION_RECIPE_DEFAULT_DEACTIVATE_FORBIDDEN");
      }

      const requestHash = this.requestHash(input);
      if (input.idempotencyKey) {
        const previous = await tx.productionRecipeIdempotency.findFirst({
          where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey }
        });
        if (previous) {
          if (previous.requestHash !== requestHash || previous.operation !== "UPDATE") {
            throw new AppError("Idempotency key already used with different payload", 409, "IDEMPOTENCY_CONFLICT");
          }
          const existingRecipe = await tx.productionRecipe.findFirst({
            where: { tenantId: input.tenantId, id: recipe.id, deletedAt: null },
            include: { materials: true }
          });
          if (existingRecipe) return existingRecipe;
        }
      }

      if (input.isDefault) {
        await tx.productionRecipe.updateMany({
          where: {
            tenantId: input.tenantId,
            brickSizeId: recipe.brickSizeId,
            isDefault: true,
            id: { not: recipe.id },
            deletedAt: null
          },
          data: { isDefault: false }
        });
      }

      const updated = await tx.productionRecipe.update({
        where: { id: recipe.id },
        data: {
          name: input.name,
          isDefault: input.isDefault,
          isActive: input.isActive,
          version: { increment: 1 },
          materials: normalizedMaterials
            ? {
                deleteMany: {},
                create: normalizedMaterials.map((row) => ({
                  tenantId: input.tenantId,
                  materialId: row.materialId,
                  unitId: row.unitId,
                  consumptionPerUnit: new Prisma.Decimal(row.consumptionPerUnit)
                }))
              }
            : undefined
        },
        include: { materials: true }
      });

      if (input.idempotencyKey) {
        await tx.productionRecipeIdempotency.create({
          data: {
            tenantId: input.tenantId,
            recipeId: updated.id,
            idempotencyKey: input.idempotencyKey,
            operation: "UPDATE",
            requestHash,
            createdBy: input.userId
          }
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "PRODUCTION_RECIPE_UPDATED",
          entityType: "production_recipe",
          entityId: updated.id,
          oldValue: recipe as never,
          newValue: updated as never,
          ipAddress: input.ipAddress
        }
      });

        return updated;
      }, { maxWait: 10000, timeout: 20000 });
    } catch (error: any) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError("Another default recipe already exists for this brick size. Refresh and try again.", 409, "PRODUCTION_RECIPE_DEFAULT_CONFLICT");
      }
      throw error;
    }
  }

  async resolveRecipeForBrick(tenantId: string, brickSizeId: string, recipeId?: string) {
    const where = {
      tenantId,
      brickSizeId,
      isActive: true,
      deletedAt: null,
      ...(recipeId ? { id: recipeId } : { isDefault: true })
    };

    const recipe = await prisma.productionRecipe.findFirst({
      where,
      include: {
        materials: {
          include: {
            material: { include: { unit: true } },
            unit: true
          }
        }
      },
      orderBy: recipeId ? undefined : [{ isDefault: "desc" }, { updatedAt: "desc" }]
    });

    if (!recipe) {
      throw new AppError("No active recipe found for selected brick size", 404, "PRODUCTION_RECIPE_NOT_FOUND");
    }
    return recipe;
  }

  private validateUniqueMaterials(materials: Array<{ materialId: string }>) {
    const ids = materials.map((row) => row.materialId);
    if (new Set(ids).size !== ids.length) {
      throw new AppError("Duplicate material rows are not allowed", 400, "PRODUCTION_DUPLICATE_MATERIAL");
    }
  }

  private async assertMaterialsAndNormalize(
    tenantId: string,
    materials: Array<{ materialId: string; unitId: string; consumptionPerUnit: number }>
  ) {
    const materialRows = await prisma.materialType.findMany({
      where: {
        tenantId,
        id: { in: materials.map((row) => row.materialId) },
        status: "ACTIVE",
        deletedAt: null
      },
      select: { id: true, unitId: true, name: true }
    });
    const units = await prisma.unit.findMany({
      where: {
        tenantId,
        id: { in: materials.map((row) => row.unitId) },
        status: "ACTIVE",
        deletedAt: null
      },
      select: { id: true, code: true }
    });
    const materialById = new Map(materialRows.map((row) => [row.id, row]));
    const unitById = new Map(units.map((row) => [row.id, row]));
    const normalized = materials.map((row) => ({ ...row }));

    for (const row of normalized) {
      const material = materialById.get(row.materialId);
      const unit = unitById.get(row.unitId);
      if (!unit) {
        throw new AppError(`Unit not found or inactive: ${row.unitId}`, 404, "UNIT_NOT_FOUND");
      }
      // Cement recipes are entered in KG by supervisors; if unit is BAG convert to per-bag basis.
      // 1 BAG = 50 KG => bag_value = kg_value / 50
      if (material && material.name.trim().toLowerCase() === "cement" && unit.code.trim().toUpperCase() === "BAG") {
        row.consumptionPerUnit = Number(
          new Prisma.Decimal(row.consumptionPerUnit)
            .div(50)
            .toDecimalPlaces(DECIMAL_POLICY.RECIPE_CONSUMPTION_MAX_SCALE, Prisma.Decimal.ROUND_HALF_UP)
            .toString()
        );
      }
    }

    for (const row of materials) {
      const expected = materialById.get(row.materialId)?.unitId;
      if (!expected) {
        throw new AppError(`Material not found or inactive: ${row.materialId}`, 404, "MATERIAL_NOT_FOUND");
      }
      if (expected !== row.unitId) {
        throw new AppError("Invalid unit for selected material", 400, "PRODUCTION_UNIT_MISMATCH");
      }
    }
    return normalized;
  }

  private requestHash(input: unknown) {
    return createHash("sha256").update(JSON.stringify(input)).digest("hex");
  }
}
