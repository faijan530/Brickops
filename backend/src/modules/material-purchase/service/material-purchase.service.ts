import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import { assertOperationalPlantAccess, resolveOperationalPlantScope } from "../../../shared/security/plant-scope";
import { MaterialPurchaseRepository } from "../repository/material-purchase.repository";

export class MaterialPurchaseService {
  private readonly repo = new MaterialPurchaseRepository();

  private ensurePlantAccess(scope: Awaited<ReturnType<typeof resolveOperationalPlantScope>>, plantId: string, code = "PLANT_ACCESS_FORBIDDEN") {
    try {
      assertOperationalPlantAccess(scope, plantId, "You are not authorized to access purchases for this plant");
    } catch (error) {
      if (error instanceof AppError && code !== "PLANT_ACCESS_FORBIDDEN") {
        throw new AppError("You are not authorized to access purchases for this plant", 403, code);
      }
      throw error;
    }
  }

  async list(tenantId: string, userId: string, page?: number, pageSize?: number, plantId?: string) {
    const plantScope = await resolveOperationalPlantScope(tenantId, userId);
    if (plantId) this.ensurePlantAccess(plantScope, plantId);
    const scopedPlantIds = plantScope.allPlants ? undefined : plantScope.plantIds;
    return this.repo.list(tenantId, page, pageSize, plantId, scopedPlantIds);
  }

  async findById(tenantId: string, userId: string, id: string) {
    const row = await this.repo.findById(tenantId, id);
    if (!row) throw new AppError("Material purchase not found", 404, "MATERIAL_PURCHASE_NOT_FOUND");

    const plantScope = await resolveOperationalPlantScope(tenantId, userId);
    this.ensurePlantAccess(plantScope, row.plantId);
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
    const [vendor, material, plant, plantScope] = await Promise.all([
      this.repo.findVendor(input.tenantId, input.vendorId),
      this.repo.findMaterial(input.tenantId, input.materialId),
      this.repo.findPlant(input.tenantId, input.plantId),
      resolveOperationalPlantScope(input.tenantId, input.userId)
    ]);
    if (!vendor) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
    if (!material) throw new AppError("Material not found", 404, "MATERIAL_NOT_FOUND");
    if (!plant) throw new AppError("Plant not found", 404, "PLANT_NOT_FOUND");
    if (!input.idempotencyKey) throw new AppError("Idempotency key is required", 400, "MATERIAL_PURCHASE_IDEMPOTENCY_REQUIRED");
    this.ensurePlantAccess(plantScope, input.plantId);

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

    const result = await this.repo.createWithFinancials({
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

    if (!result.reused) {
      await businessNotificationHooks.materialPurchaseRecorded({
        tenantId: input.tenantId,
        actorUserId: input.userId,
        plantId: input.plantId,
        purchaseId: result.purchase.id,
        totalAmount: result.purchase.totalAmount
      });
    }
    return result;
  }

  async delete(input: { tenantId: string; purchaseId: string; userId: string; reason: string; ipAddress?: string; }) {
    const purchase = await this.repo.findById(input.tenantId, input.purchaseId);
    if (!purchase) throw new AppError("Material purchase not found", 404, "MATERIAL_PURCHASE_NOT_FOUND");

    const plantScope = await resolveOperationalPlantScope(input.tenantId, input.userId);
    this.ensurePlantAccess(plantScope, purchase.plantId);

    const result = await this.repo.deleteWithFinancials(input);
    await businessNotificationHooks.materialPurchaseDeleted({
      tenantId: input.tenantId,
      actorUserId: input.userId,
      plantId: purchase.plantId,
      purchaseId: purchase.id,
      reason: input.reason
    });
    return result;
  }
}
