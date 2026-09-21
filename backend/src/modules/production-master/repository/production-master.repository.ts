import { EntityStatus, Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

type MasterListInput = {
  tenantId: string;
  plantId?: string;
  plantIds?: string[];
  status?: EntityStatus;
};

export class ProductionMasterRepository {
  findPlant(tenantId: string, plantId: string) {
    return prisma.plant.findFirst({
      where: { id: plantId, tenantId, deletedAt: null },
      select: { id: true, status: true, name: true }
    });
  }

  listSupervisorOptions(tenantId: string, plantId: string) {
    return prisma.user.findMany({
      where: {
        tenantId,
        status: "ACTIVE",
        deletedAt: null,
        OR: [
          { role: { name: "Owner" } },
          { memberships: { some: { plantId, isActive: true } } }
        ]
      },
      select: {
        id: true,
        fullName: true,
        role: { select: { name: true } }
      },
      orderBy: [{ fullName: "asc" }, { id: "asc" }]
    });
  }

  createMachine(input: { tenantId: string; plantId: string; name: string; code?: string | null }) {
    return prisma.productionMachine.create({
      data: {
        tenantId: input.tenantId,
        plantId: input.plantId,
        name: input.name,
        code: input.code ?? null
      }
    });
  }

  listMachines(input: MasterListInput) {
    return prisma.productionMachine.findMany({
      where: {
        tenantId: input.tenantId,
        deletedAt: null,
        ...(input.plantId
          ? { plantId: input.plantId }
          : input.plantIds
            ? { plantId: { in: input.plantIds } }
            : {}),
        ...(input.status ? { status: input.status } : {})
      },
      orderBy: [{ plantId: "asc" }, { name: "asc" }]
    });
  }

  findMachineById(tenantId: string, id: string) {
    return prisma.productionMachine.findFirst({
      where: { tenantId, id, deletedAt: null }
    });
  }

  updateMachine(
    tenantId: string,
    id: string,
    data: Prisma.ProductionMachineUpdateManyMutationInput
  ) {
    return prisma.productionMachine.updateMany({
      where: { tenantId, id, deletedAt: null },
      data
    });
  }

  createShift(input: {
    tenantId: string;
    plantId: string;
    name: string;
    startTime?: string | null;
    endTime?: string | null;
  }) {
    return prisma.productionShift.create({
      data: {
        tenantId: input.tenantId,
        plantId: input.plantId,
        name: input.name,
        startTime: input.startTime ?? null,
        endTime: input.endTime ?? null
      }
    });
  }

  listShifts(input: MasterListInput) {
    return prisma.productionShift.findMany({
      where: {
        tenantId: input.tenantId,
        deletedAt: null,
        ...(input.plantId
          ? { plantId: input.plantId }
          : input.plantIds
            ? { plantId: { in: input.plantIds } }
            : {}),
        ...(input.status ? { status: input.status } : {})
      },
      orderBy: [{ plantId: "asc" }, { name: "asc" }]
    });
  }

  findShiftById(tenantId: string, id: string) {
    return prisma.productionShift.findFirst({
      where: { tenantId, id, deletedAt: null }
    });
  }

  updateShift(
    tenantId: string,
    id: string,
    data: Prisma.ProductionShiftUpdateManyMutationInput
  ) {
    return prisma.productionShift.updateMany({
      where: { tenantId, id, deletedAt: null },
      data
    });
  }
}
