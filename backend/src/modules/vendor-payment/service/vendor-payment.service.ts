import { Prisma, VendorPaymentMethod, PaymentPurpose } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import { VendorPaymentRepository } from "../repository/vendor-payment.repository";

export class VendorPaymentService {
  private readonly repo = new VendorPaymentRepository();

  list(tenantId: string, page?: number, pageSize?: number, vendorId?: string) {
    return this.repo.list(tenantId, page, pageSize, vendorId);
  }

  async create(input: {
    tenantId: string;
    userId: string;
    vendorId: string;
    amount: number;
    paymentMethod: VendorPaymentMethod;
    paymentDate: string;
    notes?: string;
    idempotencyKey?: string;
    ipAddress?: string;
    cashierId?: string;
    plantId?: string;
    purpose?: PaymentPurpose;
  }) {
    if (input.amount <= 0) throw new AppError("Amount must be greater than zero", 400, "VENDOR_PAYMENT_AMOUNT_INVALID");

    if (input.cashierId && !input.plantId) {
      throw new AppError("Plant ID is required when cashier is selected", 400, "PLANT_REQUIRED");
    }

    if (input.plantId) {
      const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
      if (userPlants.length > 0 && !userPlants.some((p) => p.plantId === input.plantId)) {
        throw new AppError("You are not authorized to make payments for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
      }
    }

    const vendor = await this.repo.findVendor(input.tenantId, input.vendorId);
    if (!vendor) throw new AppError("Vendor not found or inactive", 404, "VENDOR_NOT_FOUND");

    const result = await this.repo.createPaymentWithLedgerAndSummary({
      tenantId: input.tenantId,
      vendorId: input.vendorId,
      amount: new Prisma.Decimal(input.amount),
      paymentMethod: input.paymentMethod,
      paymentDate: new Date(input.paymentDate),
      paidByUserId: input.userId,
      notes: input.notes,
      idempotencyKey: input.idempotencyKey,
      ipAddress: input.ipAddress,
      cashierId: input.cashierId,
      plantId: input.plantId,
      purpose: input.purpose ?? PaymentPurpose.AUTO
    });

    return result;
  }

  async reverse(input: {
    tenantId: string;
    paymentId: string;
    userId: string;
    reason: string;
    ipAddress?: string;
  }) {
    const payment = await this.repo.findById(input.tenantId, input.paymentId);
    if (!payment) throw new AppError("Vendor payment not found", 404, "VENDOR_PAYMENT_NOT_FOUND");

    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    // If the payment is linked to a purchase, verify user plant access
    if (payment.idempotencyKey && payment.idempotencyKey.endsWith(":pay")) {
      const purchaseKey = payment.idempotencyKey.slice(0, -4);
      const purchase = await this.repo.findPurchaseByKey(input.tenantId, purchaseKey);
      if (purchase && userPlants.length > 0 && !userPlants.some((p) => p.plantId === purchase.plantId)) {
        throw new AppError("You are not authorized to reverse payments for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
      }
    }

    // Verify user plant access if plantId is explicitly set on vendor payment
    if (payment.plantId && userPlants.length > 0 && !userPlants.some((p) => p.plantId === payment.plantId)) {
      throw new AppError("You are not authorized to reverse payments for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }

    const result = await this.repo.reverseWithFinancials(input);
    await businessNotificationHooks.vendorPaymentReversed({
      tenantId: input.tenantId,
      actorUserId: input.userId,
      vendorId: payment.vendorId,
      paymentId: input.paymentId,
      plantId: payment.plantId ?? undefined
    });
    return result;
  }
}

