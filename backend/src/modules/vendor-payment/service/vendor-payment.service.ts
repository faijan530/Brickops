import { Prisma, VendorPaymentMethod, PaymentPurpose } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import {
  assertOperationalPlantAccess,
  resolveOperationalPlantScope
} from "../../../shared/security/plant-scope";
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

    const plantScope = await resolveOperationalPlantScope(input.tenantId, input.userId);
    if (input.plantId) {
      assertOperationalPlantAccess(
        plantScope,
        input.plantId,
        "You are not authorized to make payments for this plant"
      );
    } else if (!plantScope.allPlants && plantScope.plantIds.length === 0) {
      throw new AppError(
        "You are not authorized to make tenant-wide vendor payments without Plant responsibility",
        403,
        "PLANT_ACCESS_FORBIDDEN"
      );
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

    const plantScope = await resolveOperationalPlantScope(input.tenantId, input.userId);
    let hasPlantProvenance = Boolean(payment.plantId);

    // If the payment is linked to a purchase, verify that Plant through the
    // same canonical A05 scope used by other operational financial flows.
    if (payment.idempotencyKey && payment.idempotencyKey.endsWith(":pay")) {
      const purchaseKey = payment.idempotencyKey.slice(0, -4);
      const purchase = await this.repo.findPurchaseByKey(input.tenantId, purchaseKey);
      if (purchase) {
        hasPlantProvenance = true;
        assertOperationalPlantAccess(
          plantScope,
          purchase.plantId,
          "You are not authorized to reverse payments for this plant"
        );
      }
    }

    if (payment.plantId) {
      assertOperationalPlantAccess(
        plantScope,
        payment.plantId,
        "You are not authorized to reverse payments for this plant"
      );
    } else if (!hasPlantProvenance && !plantScope.allPlants && plantScope.plantIds.length === 0) {
      throw new AppError(
        "You are not authorized to reverse tenant-wide vendor payments without Plant responsibility",
        403,
        "PLANT_ACCESS_FORBIDDEN"
      );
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

