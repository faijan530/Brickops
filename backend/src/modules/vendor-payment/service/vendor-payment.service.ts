import { Prisma, VendorPaymentMethod } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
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
  }) {
    if (input.amount <= 0) throw new AppError("Amount must be greater than zero", 400, "VENDOR_PAYMENT_AMOUNT_INVALID");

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
      ipAddress: input.ipAddress
    });

    return result;
  }
}
