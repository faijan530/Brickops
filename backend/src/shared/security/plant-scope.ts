import { AppError } from "../../core/exceptions/app-error";
import { prisma } from "../../core/prisma/client";

export type OperationalPlantScope = {
  allPlants: boolean;
  plantIds: string[];
};

/**
 * Operational plant authorization for tenant business modules.
 * Owner is explicitly tenant-wide. Every other role is limited to active
 * UserPlant memberships whose Plant is also active/non-deleted.
 */
export async function resolveOperationalPlantScope(tenantId: string, userId: string): Promise<OperationalPlantScope> {
  const user = await prisma.user.findFirst({
    where: { id: userId, tenantId, status: "ACTIVE", deletedAt: null },
    select: { role: { select: { name: true } } }
  });

  if (!user) {
    throw new AppError("Active user is required for plant access", 403, "USER_ACCESS_REQUIRED");
  }

  const memberships = await prisma.userPlant.findMany({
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
