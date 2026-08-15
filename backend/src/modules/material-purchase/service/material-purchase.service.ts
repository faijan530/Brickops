import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { MaterialPurchaseRepository } from "../repository/material-purchase.repository";

export class MaterialPurchaseService {
  private readonly repo = new MaterialPurchaseRepository();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string, code = "PLANT_ACCESS_FORBIDDEN") {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access purchases for this plant", 403, code);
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
    if (!row) throw new AppError("Material purchase not found", 404, "MATERIAL_PURCHASE_NOT_FOUND");

    const userPlants = await this.repo.listUserPlants(tenantId, userId);
    this.ensurePlantAccess(userPlants, row.plantId);
    return row;
  }

  async create(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    vendorId: string;
    materialId: string;
    quantity: number;
    rate: number;
    transportCost?: number;
    paymentStatus: "PAID" | "PARTIAL" | "DUE";
    paidAmount?: number;
    paymentMethod?: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
    paymentDate?: string;
    paymentNotes?: string;
    invoiceNumber?: string;
    purchaseDate: string;
    notes?: string;
    idempotencyKey: string;
    ipAddress?: string;
    cashierId?: string;
    useAdvance?: boolean;
    advanceApplyAmount?: number;
  }) {
    const [vendor, material, plant] = await Promise.all([this.repo.findVendor(input.tenantId, input.vendorId), this.repo.findMaterial(input.tenantId, input.materialId), this.repo.findPlant(input.tenantId, input.plantId)]);
    if (!vendor) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
    if (!material) throw new AppError("Material not found", 404, "MATERIAL_NOT_FOUND");
    if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
    if (!input.idempotencyKey) throw new AppError("Idempotency key is required", 400, "MATERIAL_PURCHASE_IDEMPOTENCY_REQUIRED");

    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, input.plantId);

    const quantity = new Prisma.Decimal(input.quantity);
    const rate = new Prisma.Decimal(input.rate);
    const transportCost = new Prisma.Decimal(input.transportCost ?? 0);
    const paidAmount = new Prisma.Decimal(input.paidAmount ?? 0);
    const advanceApplyAmount = typeof input.advanceApplyAmount === "number" ? new Prisma.Decimal(input.advanceApplyAmount) : undefined;
    const materialAmount = quantity.mul(rate);
    const totalAmount = materialAmount.add(transportCost);

    if (paidAmount.greaterThan(totalAmount)) throw new AppError("Paid amount cannot exceed total amount", 400, "MATERIAL_PURCHASE_PAID_AMOUNT_INVALID");

    const fullyCoveredByAdvance = input.useAdvance === true && paidAmount.equals(0) && advanceApplyAmount !== undefined && advanceApplyAmount.equals(totalAmount);

    if (input.paymentStatus === "PAID" && !(paidAmount.equals(totalAmount) || fullyCoveredByAdvance)) {
      throw new AppError("PAID purchases must be fully settled by cash or by vendor advance", 400, "MATERIAL_PURCHASE_PAYMENT_STATUS_INVALID");
    }
    if (input.paymentStatus === "PARTIAL" && (paidAmount.lessThanOrEqualTo(0) || paidAmount.greaterThanOrEqualTo(totalAmount))) {
      throw new AppError("Paid amount must be between 0 and total amount for PARTIAL status", 400, "MATERIAL_PURCHASE_PAYMENT_STATUS_INVALID");
    }
    if (paidAmount.equals(0) && (input.paymentMethod || input.cashierId || input.paymentDate || input.paymentNotes)) {
      throw new AppError("Payment details must be omitted when no cash is paid", 400, "MATERIAL_PURCHASE_PAYMENT_STATUS_INVALID");
    }

    if (paidAmount.greaterThan(0)) {
      if (!input.paymentMethod) throw new AppError("Payment method is required for cash payments", 400, "MATERIAL_PURCHASE_PAYMENT_METHOD_REQUIRED");
      if (!input.cashierId) throw new AppError("Cashier is required for cash payments", 400, "MATERIAL_PURCHASE_CASHIER_REQUIRED");
    }

    return this.repo.createWithFinancials({
      tenantId: input.tenantId,
      plantId: input.plantId,
      vendorId: input.vendorId,
      materialId: input.materialId,
      unitId: material.unitId,
      quantity,
      rate,
      materialAmount,
      transportCost,
      totalAmount,
      paymentStatus: input.paymentStatus,
      paidAmount,
      dueAmount: totalAmount.sub(paidAmount),
      paymentMethod: input.paymentMethod,
      paymentDate: input.paymentDate ? new Date(input.paymentDate) : undefined,
      paymentNotes: input.paymentNotes,
      invoiceNumber: input.invoiceNumber,
      purchaseDate: new Date(input.purchaseDate),
      notes: input.notes,
      idempotencyKey: input.idempotencyKey,
      createdBy: input.userId,
      ipAddress: input.ipAddress,
      cashierId: input.cashierId,
      useAdvance: input.useAdvance,
      advanceApplyAmount: typeof input.advanceApplyAmount === "number" ? new Prisma.Decimal(input.advanceApplyAmount) : undefined
    });
  }

  async delete(input: { tenantId: string; purchaseId: string; userId: string; reason: string; ipAddress?: string; }) {
    const purchase = await this.repo.findById(input.tenantId, input.purchaseId);
    if (!purchase) throw new AppError("Material purchase not found", 404, "MATERIAL_PURCHASE_NOT_FOUND");

    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, purchase.plantId);

    return this.repo.deleteWithFinancials(input);
  }
}
