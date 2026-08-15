import { AppError } from "../../../core/exceptions/app-error";
import { Prisma } from "@prisma/client";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { VendorRepository } from "../../vendor/repository/vendor.repository";
import { VendorLedgerRepository } from "../repository/vendor-ledger.repository";

export class VendorLedgerService {
  private readonly repo = new VendorLedgerRepository();
  private readonly vendorRepo = new VendorRepository();
  private readonly auditRepository = new AuditRepository();

  async listByVendor(input: {
    tenantId: string;
    vendorId: string;
    page?: number;
    pageSize?: number;
    entryType?: "PURCHASE" | "PAYMENT" | "ADJUSTMENT" | "OPENING_BALANCE" | "ADVANCE_APPLIED" | "ADVANCE_REVERSAL";
    referenceType?: "PURCHASE" | "ADJUSTMENT" | "PRODUCTION" | "PAYMENT" | "OPENING_BALANCE" | "ADVANCE_SETTLEMENT";
    referenceId?: string;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const vendor = await this.vendorRepo.findById(input.tenantId, input.vendorId);
    if (!vendor) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");

    return this.repo.listByVendor(
      input.tenantId,
      input.vendorId,
      {
        entryType: input.entryType,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        dateFrom: input.dateFrom ? new Date(input.dateFrom) : undefined,
        dateTo: input.dateTo ? new Date(input.dateTo) : undefined
      },
      input.page,
      input.pageSize
    );
  }

  async createAdjustment(input: {
    tenantId: string;
    userId: string;
    vendorId: string;
    direction: "DEBIT" | "CREDIT";
    amount: number;
    adjustmentDate: string;
    notes?: string;
    idempotencyKey?: string;
    ipAddress?: string;
  }) {
    if (input.amount <= 0) throw new AppError("Amount must be greater than zero", 400, "VENDOR_ADJUSTMENT_AMOUNT_INVALID");

    const vendor = await this.vendorRepo.findById(input.tenantId, input.vendorId);
    if (!vendor || vendor.status !== "ACTIVE") throw new AppError("Vendor not found or inactive", 404, "VENDOR_NOT_FOUND");

    const result = await this.repo.createAdjustmentWithSummary({
      tenantId: input.tenantId,
      vendorId: input.vendorId,
      createdBy: input.userId,
      direction: input.direction,
      amount: new Prisma.Decimal(input.amount),
      adjustmentDate: new Date(input.adjustmentDate),
      notes: input.notes,
      idempotencyKey: input.idempotencyKey
    });

    await this.auditRepository.createLog({
      tenantId: input.tenantId,
      userId: input.userId,
      action: "VENDOR_LEDGER_UPDATED",
      entityType: "vendor",
      entityId: input.vendorId,
      newValue: {
        referenceId: result.ledger.referenceId,
        referenceType: "ADJUSTMENT",
        entryType: "ADJUSTMENT",
        direction: input.direction
      },
      ipAddress: input.ipAddress
    });

    return result;
  }
}
