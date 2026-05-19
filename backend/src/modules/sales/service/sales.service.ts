import { SalesStatus } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { SalesRepository } from "../repository/sales.repository";

export class SalesService {
  private readonly repo = new SalesRepository();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access sales for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async create(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    customerId: string;
    salesDate: string;
    deliveryDate?: string;
    notes?: string;
    idempotencyKey: string;
    initialStatus?: SalesStatus;
    invoiceType?: "GST" | "NON_GST";
    receivedAmount?: number;
    items: Array<{ brickSizeId: string; quantity: number; rate: number }>;
    ipAddress?: string;
  }) {
    if (!input.items.length) throw new AppError("At least one sale item is required", 400, "SALE_ITEMS_REQUIRED");
    if (!input.idempotencyKey) throw new AppError("Idempotency key is required", 400, "SALE_IDEMPOTENCY_REQUIRED");

    const [customer, plant, userPlants, bricks] = await Promise.all([
      this.repo.findCustomer(input.tenantId, input.customerId),
      this.repo.findPlant(input.tenantId, input.plantId),
      this.repo.listUserPlants(input.tenantId, input.userId),
      this.repo.findActiveBricks(input.tenantId, input.items.map((row) => row.brickSizeId))
    ]);

    if (!customer) throw new AppError("Customer not found or inactive", 404, "CUSTOMER_NOT_FOUND");
    if (!plant) throw new AppError("Plant not found or inactive", 404, "PLANT_NOT_FOUND");
    this.ensurePlantAccess(userPlants, input.plantId);
    if (bricks.length !== new Set(input.items.map((x) => x.brickSizeId)).size) {
      throw new AppError("One or more brick sizes are invalid", 400, "SALE_BRICK_INVALID");
    }

    try {
      return await this.repo.create({
        tenantId: input.tenantId,
        userId: input.userId,
        plantId: input.plantId,
        customerId: input.customerId,
        salesDate: new Date(input.salesDate),
        deliveryDate: input.deliveryDate ? new Date(input.deliveryDate) : undefined,
        notes: input.notes,
        idempotencyKey: input.idempotencyKey,
        initialStatus: input.initialStatus ?? SalesStatus.CONFIRMED,
        invoiceType: input.invoiceType ?? "GST",
        receivedAmount: input.receivedAmount ?? 0,
        items: input.items,
        ipAddress: input.ipAddress
      });
    } catch (error: any) {
      if (error.message?.includes("Insufficient finished stock")) {
        throw new AppError(error.message, 400, "INSUFFICIENT_FINISHED_STOCK");
      }
      if (error.message?.startsWith("Invalid paid amount")) {
        throw new AppError(error.message, 400, "SALE_PAYMENT_INVALID");
      }
      throw error;
    }
  }

  async list(input: {
    tenantId: string;
    userId: string;
    search?: string;
    invoiceNumber?: string;
    salesDateFrom?: string;
    salesDateTo?: string;
    plantId?: string;
    customerId?: string;
    salesStatus?: SalesStatus;
    page?: number;
    pageSize?: number;
  }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.list({ ...input, plantIds: scopedPlantIds });
  }

  async getById(tenantId: string, userId: string, id: string) {
    const sale = await this.repo.findById(tenantId, id);
    if (!sale) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
    const userPlants = await this.repo.listUserPlants(tenantId, userId);
    this.ensurePlantAccess(userPlants, sale.plantId);
    return sale;
  }

  async updateStatus(input: {
    tenantId: string;
    userId: string;
    saleId: string;
    nextStatus: SalesStatus;
    idempotencyKey: string;
    expectedStatusVersion?: number;
    ipAddress?: string;
  }) {
    const sale = await this.repo.findById(input.tenantId, input.saleId);
    if (!sale) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, sale.plantId);

    try {
      const updated = await this.repo.updateStatus({ ...input });
      if (!updated) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
      return updated;
    } catch (error: any) {
      if (error.message?.startsWith("Invalid status transition")) throw new AppError(error.message, 400, "SALE_STATUS_INVALID_TRANSITION");
      if (error.message?.includes("Insufficient finished stock")) throw new AppError(error.message, 400, "INSUFFICIENT_FINISHED_STOCK");
      if (error.message?.startsWith("Stale status update")) throw new AppError(error.message, 409, "SALE_STATUS_STALE");
      if (error.message?.startsWith("Invalid paid amount")) throw new AppError(error.message, 400, "SALE_PAYMENT_INVALID");
      throw error;
    }
  }
}
