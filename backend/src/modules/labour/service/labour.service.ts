import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { LabourRepository } from "../repository/labour.repository";
import { prisma } from "../../../core/prisma/client";

export class LabourService {
  private readonly repo = new LabourRepository();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string, code = "PLANT_ACCESS_FORBIDDEN") {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access labour for this plant", 403, code);
    }
  }

  async list(input: {
    tenantId: string;
    userId: string;
    page?: number;
    pageSize?: number;
    plantId?: string;
    contractorName?: string;
    productionId?: string;
    search?: string;
  }) {
    const { tenantId, userId, page, pageSize, plantId, contractorName, productionId, search } = input;
    const userPlants = await this.repo.listUserPlants(tenantId, userId);
    if (plantId) this.ensurePlantAccess(userPlants, plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.list({ tenantId, page, pageSize, plantId, plantIds: scopedPlantIds, contractorName, productionId, search });
  }

  async summary(input: { tenantId: string; userId: string; plantId?: string; contractorName?: string; productionId?: string }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.summary({ tenantId: input.tenantId, plantId: input.plantId, plantIds: scopedPlantIds, contractorName: input.contractorName, productionId: input.productionId });
  }

  async create(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    productionId?: string;
    contractorName?: string;
    labourGroupName: string;
    workerCount: number;
    workDate: string;
    wageAmount: number;
    notes?: string;
    idempotencyKey: string;
    ipAddress?: string;
  }) {
    const [plant, production] = await Promise.all([
      prisma.plant.findFirst({ where: { tenantId: input.tenantId, id: input.plantId, status: "ACTIVE", deletedAt: null } }),
      input.productionId ? prisma.production.findFirst({ where: { tenantId: input.tenantId, id: input.productionId } }) : Promise.resolve(null)
    ]);
    if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
    if (input.productionId && !production) throw new AppError("Production not found", 404, "PRODUCTION_NOT_FOUND");
    if (input.productionId && production!.plantId !== input.plantId) {
      throw new AppError("Production does not belong to selected plant", 400, "LABOUR_PRODUCTION_PLANT_MISMATCH");
    }
    if (!input.idempotencyKey) throw new AppError("Idempotency key is required", 400, "LABOUR_IDEMPOTENCY_REQUIRED");

    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, input.plantId);

    return this.repo.create({
      tenantId: input.tenantId,
      plantId: input.plantId,
      productionId: input.productionId,
      contractorName: input.contractorName,
      labourGroupName: input.labourGroupName,
      workerCount: input.workerCount,
      workDate: new Date(input.workDate),
      wageAmount: new Prisma.Decimal(input.wageAmount),
      notes: input.notes,
      idempotencyKey: input.idempotencyKey,
      createdBy: input.userId,
      ipAddress: input.ipAddress
    });
  }
}
