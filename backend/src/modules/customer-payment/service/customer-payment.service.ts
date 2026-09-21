import { Prisma, CustomerPaymentMethod, PaymentPurpose } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import { CustomerPaymentRepository } from "../repository/customer-payment.repository";

export class CustomerPaymentService {
  private readonly repo = new CustomerPaymentRepository();

  list(input: {
    tenantId: string;
    page?: number;
    pageSize?: number;
    customerId?: string;
    paymentMethod?: CustomerPaymentMethod;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }) {
    return this.repo.list(input.tenantId, input.page, input.pageSize, {
      customerId: input.customerId,
      paymentMethod: input.paymentMethod,
      dateFrom: input.dateFrom ? new Date(input.dateFrom) : undefined,
      dateTo: input.dateTo ? new Date(input.dateTo) : undefined,
      search: input.search
    });
  }

  async create(input: {
    tenantId: string;
    userId: string;
    customerId: string;
    amount: number;
    paymentMethod: CustomerPaymentMethod;
    paymentDate: string;
    notes?: string;
    idempotencyKey?: string;
    ipAddress?: string;
    cashierId?: string;
    purpose?: PaymentPurpose;
  }) {
    if (input.amount <= 0) throw new AppError("Amount must be greater than zero", 400, "CUSTOMER_PAYMENT_AMOUNT_INVALID");

    const customer = await this.repo.findCustomer(input.tenantId, input.customerId);
    if (!customer) throw new AppError("Customer not found or inactive", 404, "CUSTOMER_NOT_FOUND");

    const result = await this.repo.createPaymentWithLedgerAndSummary({
      tenantId: input.tenantId,
      customerId: input.customerId,
      amount: new Prisma.Decimal(input.amount),
      paymentMethod: input.paymentMethod,
      paymentDate: new Date(input.paymentDate),
      receivedByUserId: input.userId,
      notes: input.notes,
      idempotencyKey: input.idempotencyKey,
      ipAddress: input.ipAddress,
      cashierId: input.cashierId,
      purpose: input.purpose ?? PaymentPurpose.AUTO
    });

    if (!result.reused) {
      await businessNotificationHooks.customerPaymentRecorded({
        tenantId: input.tenantId,
        actorUserId: input.userId,
        customerId: input.customerId,
        paymentId: result.payment.id,
        amount: input.amount
      });
    }
    return result;
  }

  async reverse(input: {
    tenantId: string;
    userId: string;
    customerId: string;
    paymentId: string;
    reason: string;
    ipAddress?: string;
  }) {
    const reason = input.reason.trim();
    if (!reason) throw new AppError("Reversal reason is required", 400, "CUSTOMER_PAYMENT_REVERSAL_REASON_REQUIRED");

    const customer = await this.repo.findCustomer(input.tenantId, input.customerId);
    if (!customer) throw new AppError("Customer not found or inactive", 404, "CUSTOMER_NOT_FOUND");

    const result = await this.repo.reverseWithFinancials({
      tenantId: input.tenantId,
      customerId: input.customerId,
      paymentId: input.paymentId,
      userId: input.userId,
      reason,
      ipAddress: input.ipAddress
    });
    await businessNotificationHooks.customerPaymentReversed({
      tenantId: input.tenantId,
      actorUserId: input.userId,
      customerId: input.customerId,
      paymentId: input.paymentId
    });
    return result;
  }
}
