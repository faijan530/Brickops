import { AppError } from "../../../core/exceptions/app-error";
import { Prisma } from "@prisma/client";
import { CustomerRepository } from "../../customer/repository/customer.repository";
import { CustomerLedgerRepository } from "../repository/customer-ledger.repository";

export class CustomerLedgerService {
  private readonly repo = new CustomerLedgerRepository();
  private readonly customerRepo = new CustomerRepository();

  async listByCustomer(input: {
    tenantId: string;
    customerId: string;
    page?: number;
    pageSize?: number;
    entryType?: "SALE" | "PAYMENT" | "ADJUSTMENT";
    referenceType?: "SALE" | "ADJUSTMENT" | "PAYMENT";
    referenceId?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }) {
    const customer = await this.customerRepo.findById(input.tenantId, input.customerId);
    if (!customer) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");

    return this.repo.listByCustomer(
      input.tenantId,
      input.customerId,
      {
        entryType: input.entryType,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        dateFrom: input.dateFrom ? new Date(input.dateFrom) : undefined,
        dateTo: input.dateTo ? new Date(input.dateTo) : undefined,
        search: input.search
      },
      input.page,
      input.pageSize
    );
  }

  async getById(input: { tenantId: string; customerId: string; ledgerId: string }) {
    const customer = await this.customerRepo.findById(input.tenantId, input.customerId);
    if (!customer) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");

    const row = await this.repo.findById(input.tenantId, input.customerId, input.ledgerId);
    if (!row) throw new AppError("Ledger entry not found", 404, "CUSTOMER_LEDGER_NOT_FOUND");
    return row;
  }

  async createAdjustment(input: {
    tenantId: string;
    userId: string;
    customerId: string;
    direction: "DEBIT" | "CREDIT";
    amount: number;
    adjustmentDate: string;
    notes?: string;
    idempotencyKey?: string;
    ipAddress?: string;
  }) {
    if (input.amount <= 0) throw new AppError("Amount must be greater than zero", 400, "CUSTOMER_ADJUSTMENT_AMOUNT_INVALID");

    const customer = await this.customerRepo.findById(input.tenantId, input.customerId);
    if (!customer || customer.status !== "ACTIVE") throw new AppError("Customer not found or inactive", 404, "CUSTOMER_NOT_FOUND");

    const result = await this.repo.createAdjustmentWithSummary({
      tenantId: input.tenantId,
      customerId: input.customerId,
      createdBy: input.userId,
      direction: input.direction,
      amount: new Prisma.Decimal(input.amount),
      adjustmentDate: new Date(input.adjustmentDate),
      notes: input.notes,
      idempotencyKey: input.idempotencyKey,
      ipAddress: input.ipAddress
    });

    return result;
  }

  async createSale(input: {
    tenantId: string;
    userId: string;
    customerId: string;
    totalAmount: number;
    receivedAmount: number;
    paymentMethod?: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
    saleDate: string;
    notes?: string;
    idempotencyKey: string;
    ipAddress?: string;
  }) {
    if (input.totalAmount <= 0) throw new AppError("Total amount must be greater than zero", 400, "CUSTOMER_SALE_AMOUNT_INVALID");
    if (input.receivedAmount < 0 || input.receivedAmount > input.totalAmount) throw new AppError("Received amount must be between 0 and total amount", 400, "CUSTOMER_SALE_RECEIVED_AMOUNT_INVALID");

    const customer = await this.customerRepo.findById(input.tenantId, input.customerId);
    if (!customer || customer.status !== "ACTIVE") throw new AppError("Customer not found or inactive", 404, "CUSTOMER_NOT_FOUND");

    try {
      return await this.repo.createSaleWithSettlement({
        tenantId: input.tenantId,
        customerId: input.customerId,
        createdBy: input.userId,
        saleDate: new Date(input.saleDate),
        totalAmount: new Prisma.Decimal(input.totalAmount),
        receivedAmount: new Prisma.Decimal(input.receivedAmount),
        paymentMethod: input.paymentMethod,
        notes: input.notes,
        idempotencyKey: input.idempotencyKey,
        ipAddress: input.ipAddress
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const replay = await this.repo.createSaleWithSettlement({
          tenantId: input.tenantId,
          customerId: input.customerId,
          createdBy: input.userId,
          saleDate: new Date(input.saleDate),
          totalAmount: new Prisma.Decimal(input.totalAmount),
          receivedAmount: new Prisma.Decimal(input.receivedAmount),
          paymentMethod: input.paymentMethod,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey,
          ipAddress: input.ipAddress
        });
        return { ...replay, reused: true };
      }
      throw error;
    }
  }
}
