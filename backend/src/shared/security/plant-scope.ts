import { Prisma } from "@prisma/client";
import { AppError } from "../../core/exceptions/app-error";
import { prisma } from "../../core/prisma/client";

export type OperationalPlantScope = {
  allPlants: boolean;
  plantIds: string[];
};

type PlantScopeDb = Pick<Prisma.TransactionClient, "user" | "userPlant" | "plant">;

/**
 * Operational plant authorization for tenant business modules.
 * Owner is explicitly tenant-wide. Every other role is limited to active
 * UserPlant memberships whose Plant is also active/non-deleted.
 */
export async function resolveOperationalPlantScope(
  tenantId: string,
  userId: string,
  db: PlantScopeDb = prisma
): Promise<OperationalPlantScope> {
  const user = await db.user.findFirst({
    where: { id: userId, tenantId, status: "ACTIVE", deletedAt: null },
    select: { role: { select: { name: true } } }
  });

  if (!user) {
    throw new AppError("Active user is required for plant access", 403, "USER_ACCESS_REQUIRED");
  }

  const memberships = await db.userPlant.findMany({
    where: {
      tenantId,
      userId,
      isActive: true,
      plant: { status: "ACTIVE", deletedAt: null }
    },
    select: { plantId: true },
    orderBy: { plantId: "asc" }
  });

  if (user.role.name === "Owner") {
    return { allPlants: true, plantIds: memberships.map((row) => row.plantId) };
  }

  return {
    allPlants: false,
    plantIds: memberships.map((row) => row.plantId)
  };
}

export function assertOperationalPlantAccess(
  scope: OperationalPlantScope,
  plantId: string,
  message = "You are not authorized to access this plant"
) {
  if (!scope.allPlants && !scope.plantIds.includes(plantId)) {
    throw new AppError(message, 403, "PLANT_ACCESS_FORBIDDEN");
  }
}

/**
 * Resolve a plant that may be selected as the current active context.
 *
 * The Plant itself must be active and belong to the authenticated tenant.
 * Owner remains tenant-wide; non-Owner access is still membership scoped by
 * resolveOperationalPlantScope().
 */
export async function resolveSelectableOperationalPlant(
  tenantId: string,
  userId: string,
  plantId: string,
  db: PlantScopeDb = prisma
) {
  const plant = await db.plant.findFirst({
    where: {
      id: plantId,
      tenantId,
      status: "ACTIVE",
      deletedAt: null
    },
    select: {
      id: true,
      name: true,
      isDefault: true,
      timezone: true
    }
  });

  if (!plant) {
    throw new AppError(
      "Selected plant is not available for this account",
      403,
      "PLANT_ACCESS_FORBIDDEN"
    );
  }

  const scope = await resolveOperationalPlantScope(tenantId, userId, db);
  assertOperationalPlantAccess(
    scope,
    plantId,
    "Selected plant is not available for this account"
  );
  return plant;
}
